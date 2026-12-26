# AI Motion Studio — GitHub/Vercel starter

This is a starter project with a root `index.html`, responsive dashboard UI, Supabase email/password authentication, project creation, media upload with Supabase-first / Cloudinary quota-fallback logic, and a server-side Claude editing-plan endpoint.

## 1. Important security rule

Do **not** paste secret API keys into `index.html`, `app.js`, or `config.js`. Those files are public to every visitor. Put secrets in Vercel Environment Variables. The included `.env.example` is a checklist only; do not replace its blank values with real keys and commit it.

## 2. Supabase setup

1. Create a Supabase project.
2. In Project Settings → API, copy Project URL and `anon`/publishable key.
3. Add these Vercel variables:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only; this starter does not expose it to the browser)
4. In Supabase → SQL Editor, run `supabase/schema.sql`.
5. In Storage, create a **private** bucket named `user-media`.
6. Add Storage policies so authenticated users can only read/write/delete objects inside a folder named with their own user UUID. Do not make the bucket public.
7. In Supabase Auth settings, configure your deployed Vercel URL as the Site URL and add it to Redirect URLs.

For this no-build starter, put only the Supabase Project URL and anon/publishable key in `config.js`. These are public client values and protected by RLS. Alternatively adapt `config.js` to your own public config delivery method. Never put the service-role key there.

## 3. Cloudinary setup

1. Create a Cloudinary account.
2. Open the Cloudinary Dashboard and copy Cloud Name, API Key, and API Secret.
3. Add to Vercel Environment Variables:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`

The browser asks `/api/cloudinary-signature` for a short-lived upload signature. The API Secret stays on the server. The app tries Supabase first and currently falls back to Cloudinary for recognized storage-capacity/quota errors. It does not silently route every error to Cloudinary.

## 4. Claude API setup

1. Create an Anthropic API account and obtain an API key.
2. Add `ANTHROPIC_API_KEY` in Vercel.
3. Optionally set `ANTHROPIC_MODEL` to a model available to your account.
4. Redeploy.

Claude API usage may be billed separately. A Claude chat subscription is not the same as API credits.

## 5. GitHub and Vercel deployment

1. Extract this ZIP.
2. Create a new GitHub repository.
3. Upload all files and folders, including `index.html`, `api/`, and `supabase/`.
4. Commit the files.
5. In Vercel, choose Add New → Project and import the GitHub repository.
6. Use the default Vite build settings. Build command: `npm run build`; output directory: `dist`.
7. Add the environment variables above in Project → Settings → Environment Variables.
8. Deploy or redeploy after adding/changing variables.

## 6. Run locally (optional)

Install Node.js, then run:

```bash
npm install
npm run dev
```

The Vercel `/api` functions are best tested after deploying to Vercel or using the Vercel CLI.

## 7. Current implementation status

Included:
- Responsive dashboard and navigation.
- Supabase email/password sign-up and login.
- Supabase project record creation.
- Supabase-first media upload.
- Cloudinary fallback for recognized Supabase capacity/quota errors.
- Upload metadata records in Supabase.
- Server-side Cloudinary signature endpoint.
- Server-side Claude editing-plan endpoint.
- Initial SQL schema and basic RLS policies.

Not yet included:
- Complete admin panel and secure admin management workflow.
- Automatic provider quota polling and recovery scheduler.
- Background upload reconciliation queue if DB metadata save fails.
- Video rendering worker, FFmpeg/Remotion export pipeline.
- Actual generative video/VFX engine.
- Full timeline editor and production-grade AI skill execution.
- Production-grade rate limiting, malware scanning, and comprehensive automated tests.

This is a functional starter foundation, not a finished commercial AI video platform. Implement and test the remaining phases before accepting public users.

## 8. Important storage note

Cloudinary fallback handles media-storage quota/capacity conditions only. It cannot replace Supabase Database, Auth, or general API capacity. If the Supabase database cannot save the upload metadata, the app reports that problem rather than claiming the upload is fully registered.
