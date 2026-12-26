/* AI Motion Studio starter. Public Supabase values are safe to expose; secrets belong in Vercel Environment Variables. */
const CONFIG = {
  supabaseUrl: window.APP_CONFIG?.SUPABASE_URL || "",
  supabaseAnonKey: window.APP_CONFIG?.SUPABASE_ANON_KEY || ""
};
let supabase = null, currentUser = null, authMode = "login", activeProjectId = null;
const $ = (id) => document.getElementById(id);
const toast = (message) => { const el=$("toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),3800); };
const esc = (s="") => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function showView(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  $(name+"View")?.classList.add("active");
  document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  const titles={dashboard:"Dashboard",motion:"Motion Graphics",vfx:"Cinematic VFX",talking:"Talking Head Editor",library:"Media Library",settings:"Settings"};
  $("pageTitle").textContent=titles[name]||"Dashboard";
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
function initSupabase(){
  if(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey && window.supabase?.createClient){
    supabase=window.supabase.createClient(CONFIG.supabaseUrl,CONFIG.supabaseAnonKey);
    $("supabaseBadge").textContent="Configured"; $("supabaseBadge").style.color="#7fe0b2";
    $("storageStatus").textContent="Supabase primary";
    supabase.auth.getSession().then(({data})=>updateSession(data.session));
    supabase.auth.onAuthStateChange((_event,session)=>updateSession(session));
  } else {
    $("supabaseBadge").textContent="Add public keys"; $("storageStatus").textContent="Configure Supabase";
  }
}
function updateSession(session){
  currentUser=session?.user||null;
  $("userChip").textContent=currentUser?.email||"Guest mode";
  $("authOpen").hidden=!!currentUser; $("logoutBtn").hidden=!currentUser;
  if(currentUser){loadLibrary(); $("recentUploads").innerHTML="<b>Welcome back!</b><p>Your media library is ready.</p>";}
  else {$("libraryList").innerHTML='<div class="empty-panel compact">Log in to view your media library.</div>';}
}
$("authOpen").onclick=()=>$("authModal").classList.add("open");
$("authClose").onclick=()=>$("authModal").classList.remove("open");
$("authModal").addEventListener("click",e=>{if(e.target===$("authModal"))$("authModal").classList.remove("open")});
document.querySelectorAll("[data-auth]").forEach(b=>b.onclick=()=>{authMode=b.dataset.auth;document.querySelectorAll("[data-auth]").forEach(x=>x.classList.toggle("selected",x===b));$("authTitle").textContent=authMode==="login"?"Sign in":"Create account";$("authSubmit").textContent=authMode==="login"?"Login":"Create account";$("authMessage").textContent="";});
$("authForm").onsubmit=async e=>{
  e.preventDefault(); if(!supabase){$("authMessage").textContent="Supabase keys are not configured yet. Follow README.md.";return;}
  const email=$("authEmail").value.trim(),password=$("authPassword").value;
  $("authSubmit").disabled=true;
  try{
    const result=authMode==="signup"?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});
    if(result.error)throw result.error;
    $("authMessage").textContent=authMode==="signup"?"Account created. Check your email if verification is enabled.":"Login successful.";
    if(authMode==="login")$("authModal").classList.remove("open");
  }catch(err){$("authMessage").textContent=err.message||"Authentication failed.";}
  finally{$("authSubmit").disabled=false;}
};
$("logoutBtn").onclick=async()=>{if(supabase)await supabase.auth.signOut();};
async function createProject(){
  if(!currentUser){toast("প্রথমে Login করুন।");$("authModal").classList.add("open");return;}
  const name=$("projectName").value.trim()||"Untitled project";
  const {data,error}=await supabase.from("projects").insert({user_id:currentUser.id,name,project_type:"motion",settings:{style:$("motionStyle").value,aspect:$("aspect").value}}).select().single();
  if(error){toast("Project save failed: "+error.message);return;}
  activeProjectId=data.id; $("projectMsg").textContent="Project created successfully.";toast("Project created.");
}
$("createProject").onclick=createProject;
function isStorageCapacityError(err){
  const s=((err?.message||"")+" "+(err?.error||"")+" "+(err?.statusCode||"")).toLowerCase();
  return s.includes("quota")||s.includes("storage limit")||s.includes("capacity")||s.includes("maximum storage")||s.includes("exceeded");
}
async function uploadCloudinary(file){
  const signRes=await fetch("/api/cloudinary-signature",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({folder:"ai-motion-studio/"+currentUser.id,resource_type:file.type.startsWith("video/")||file.type.startsWith("audio/")?"video":"image"})});
  const sign=await signRes.json(); if(!signRes.ok)throw new Error(sign.error||"Cloudinary signing failed");
  const resource=sign.resource_type;
  const body=new FormData(); body.append("file",file); body.append("api_key",sign.api_key); body.append("timestamp",sign.timestamp); body.append("folder",sign.folder); body.append("signature",sign.signature);
  const response=await fetch(`https://api.cloudinary.com/v1_1/${sign.cloud_name}/${resource}/upload`,{method:"POST",body});
  const data=await response.json(); if(!response.ok)throw new Error(data.error?.message||"Cloudinary upload failed");
  return {provider:"cloudinary",url:data.secure_url,path:data.public_id,public_id:data.public_id,resource_type:data.resource_type};
}
async function uploadOne(file){
  if(!currentUser||!supabase)throw new Error("Please login and configure Supabase first.");
  const bucket="user-media";
  let stored;
  const {data:primaryData,error:primaryError}=await supabase.storage.from(bucket).upload(`${currentUser.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`,file,{upsert:false,contentType:file.type});
  if(!primaryError){
    const {data:urlData}=supabase.storage.from(bucket).createSignedUrl(primaryData.path,3600);
    stored={provider:"supabase",path:primaryData.path,url:urlData?.signedUrl||null,public_id:null,resource_type:file.type.startsWith("video/")||file.type.startsWith("audio/")?"video":"image"};
  }else{
    if(!isStorageCapacityError(primaryError)) throw new Error("Supabase upload failed (not a confirmed quota error): "+primaryError.message);
    stored=await uploadCloudinary(file);
  }
  const record={user_id:currentUser.id,project_id:activeProjectId,original_filename:file.name,storage_provider:stored.provider,storage_path:stored.path,storage_url:stored.url,cloudinary_public_id:stored.public_id,resource_type:stored.resource_type,mime_type:file.type,file_size:file.size,upload_status:"uploaded"};
  const {error:dbError}=await supabase.from("uploads").insert(record);
  if(dbError){
    // Do not report success: the file exists but metadata needs reconciliation.
    throw new Error("File uploaded to "+stored.provider+" but metadata save failed. Contact admin before retrying. "+dbError.message);
  }
  return stored;
}
$("uploadBtn").onclick=()=>$("mediaInput").click();
$("mediaInput").onchange=async()=>{
  const files=[...$("mediaInput").files]; if(!files.length)return;
  if(!currentUser){toast("Upload করতে Login করুন।");$("authModal").classList.add("open");return;}
  $("uploadResults").innerHTML=""; $("uploadProgress").textContent="Uploading...";
  for(let i=0;i<files.length;i++){
    const file=files[i]; $("uploadProgress").textContent=`Uploading ${i+1}/${files.length}: ${file.name}`;
    try{const result=await uploadOne(file);$("uploadResults").innerHTML+=`<div>✓ ${esc(file.name)} — <b>${result.provider}</b></div>`;}
    catch(err){$("uploadResults").innerHTML+=`<div>✕ ${esc(file.name)} — ${esc(err.message)}</div>`;}
  }
  $("uploadProgress").textContent="Upload queue finished."; $("mediaInput").value=""; loadLibrary();
};
async function loadLibrary(){
  if(!supabase||!currentUser)return;
  const {data,error}=await supabase.from("uploads").select("id,original_filename,storage_provider,file_size,created_at").order("created_at",{ascending:false}).limit(50);
  if(error){$("libraryList").innerHTML=`<p class="hint">${esc(error.message)}</p>`;return;}
  if(!data?.length){$("libraryList").innerHTML='<div class="empty-panel compact">No uploads yet. Upload your first media file.</div>';return;}
  $("libraryList").innerHTML=data.map(f=>`<div class="library-item"><span>${esc(f.original_filename)}<br><small class="muted">${(f.file_size/1024/1024).toFixed(2)} MB</small></span><span class="badge">${esc(f.storage_provider)}</span></div>`).join("");
}
async function askAI(prompt,style){
  const r=await fetch("/api/ai-plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,style})});
  const data=await r.json(); if(!r.ok)throw new Error(data.error||"AI request failed");return data;
}
$("generatePlan").onclick=async()=>{
  const prompt=$("talkingPrompt").value.trim(); if(!prompt){toast("Editing instruction লিখুন।");return;}
  $("planResult").textContent="Generating plan...";
  try{const result=await askAI(prompt,$("talkingStyle").value);$("planResult").textContent=JSON.stringify(result.plan,null,2);}
  catch(e){$("planResult").textContent=e.message;}
};
$("vfxPlan").onclick=async()=>{
  const prompt=$("vfxPrompt").value.trim();if(!prompt){toast("VFX description লিখুন।");return;}
  $("vfxResult").textContent="Preparing brief...";
  try{const result=await askAI("Create a VFX production brief. "+prompt,$("vfxLook").value);$("vfxResult").textContent=JSON.stringify(result.plan,null,2);}
  catch(e){$("vfxResult").textContent=e.message;}
};
initSupabase();
