module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ error: "ANTHROPIC_API_KEY is not configured in Vercel." });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const prompt = String(body.prompt || "").slice(0, 6000);
    const style = String(body.style || "professional").slice(0, 100);
    if (!prompt) return res.status(400).json({ error: "Prompt is required." });
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest",
        max_tokens: 1800,
        system: "You are a professional video editing planner. Return valid JSON only. Do not include markdown fences. Produce a safe editing-plan draft; do not include executable code.",
        messages: [{ role: "user", content: `Style: ${style}\nTask: ${prompt}\nReturn JSON with project, editing_notes, and tracks. Each track must describe supported timeline operations only.` }]
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.error?.message || "Anthropic API request failed." });
    const raw = data.content?.filter(x => x.type === "text").map(x => x.text).join("\n") || "{}";
    let plan; try { plan = JSON.parse(raw); } catch { plan = { raw_plan: raw, warning: "Model output was not valid JSON; review before use." }; }
    return res.status(200).json({ plan });
  } catch (e) { return res.status(500).json({ error: e.message || "Server error." }); }
};
