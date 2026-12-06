// One-off: creates the GitHub App via the manifest flow and writes its credentials to apps/api/.env
// (git-ignored). Credentials are never printed. Run: node scripts/create-github-app.mjs, open http://localhost:3999
import http from "node:http";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const name = process.argv[2] ?? "decisions-lens-noamyg";
const manifest = {
  name,
  url: "https://decisions.sdlc-experts.com/",
  hook_attributes: { url: "https://sdlc-experts.github.io/decisions/hooks-unused", active: false },
  redirect_url: "http://localhost:3999/done",
  callback_urls: ["http://localhost:3000/api/auth/callback"],
  public: false,
  request_oauth_on_install: false,
  default_permissions: { contents: "write", pull_requests: "write", metadata: "read" },
  default_events: [],
};
// GitHub echoes this back on /done, so only the flow started from this page can write credentials (D-021).
const state = crypto.randomUUID();
const page = `<!doctype html><html><body style="font-family:sans-serif;padding:40px">
<form id="f" action="https://github.com/settings/apps/new?state=${state}" method="post">
<input type="hidden" name="manifest" value='${JSON.stringify(manifest).replace(/'/g, "&#39;")}'>
<button type="submit" style="font-size:20px;padding:12px 24px">Create GitHub App "${name}"</button></form></body></html>`;

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:3999");
  if (url.pathname === "/done") {
    const code = url.searchParams.get("code") ?? "";
    if (url.searchParams.get("state") !== state || !/^[A-Za-z0-9_-]+$/.test(code)) {
      res.writeHead(403); res.end("Refused: this request did not come from the app creation started here.");
      return;
    }
    const r = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, {
      method: "POST", headers: { Accept: "application/vnd.github+json" },
    });
    const app = await r.json();
    if (!r.ok) { res.end("Conversion failed: " + r.status); return; }
    mkdirSync(join(root, "apps/api/secrets"), { recursive: true });
    writeFileSync(join(root, "apps/api/secrets/github-app.pem"), app.pem);
    writeFileSync(join(root, "apps/api/.env"), [
      `GITHUB_APP_ID=${app.id}`,
      `GITHUB_APP_SLUG=${app.slug}`,
      `GITHUB_CLIENT_ID=${app.client_id}`,
      `GITHUB_CLIENT_SECRET=${app.client_secret}`,
      `GITHUB_PRIVATE_KEY_PATH=secrets/github-app.pem`,
      `SESSION_SECRET=${crypto.randomUUID()}${crypto.randomUUID()}`,
      `PORT=3000`,
      `FRONTEND_ORIGINS=http://localhost:4200,https://decisions.sdlc-experts.com`,
      `FRONTEND_URL=https://decisions.sdlc-experts.com/`,
      "",
    ].join("\n"));
    res.writeHead(302, { Location: `https://github.com/apps/${app.slug}/installations/new` });
    res.end();
    console.log(`App created: ${app.slug} (id ${app.id}). Credentials written to apps/api/.env`);
    setTimeout(() => process.exit(0), 500);
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html" }); res.end(page);
}).listen(3999, "127.0.0.1", () => console.log("Open http://localhost:3999"));
