import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const action = process.argv[2] ?? "deploy";
const cli = path.join(root, "node_modules", "@opennextjs", "cloudflare", "dist", "cli", "index.js");

// Build-time values for the Next.js config (rewrites) and runtime vars. The
// Worker's wrangler.jsonc supplies the runtime values in production; these
// defaults make a direct build/deploy reproduce the same configuration.
const env = {
  ...process.env,
  PORTFOLIO_BACKEND_URL: process.env.PORTFOLIO_BACKEND_URL || "https://hredoy-portfolio-backend.onrender.com",
  SITE_URL: process.env.SITE_URL || "https://oxytumzone.com",
};

async function warmBackend() {
  try {
    await fetch(`${env.PORTFOLIO_BACKEND_URL.replace(/\/$/, "")}/healthz`, {
      signal: AbortSignal.timeout(65000),
    });
  } catch {
    // The build tolerates a cold backend; the first runtime request revalidates.
  }
}

function run(args) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, env, stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (action === "build") {
  await warmBackend();
  run(["build"]);
} else if (action === "preview") {
  await warmBackend();
  run(["build"]);
  run(["preview"]);
} else if (action === "deploy") {
  await warmBackend();
  run(["build"]);
  run(["deploy"]);
} else {
  console.error("Usage: node scripts/cloudflare.mjs <build|preview|deploy>");
  process.exit(1);
}
