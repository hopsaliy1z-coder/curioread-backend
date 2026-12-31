import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    try {
      process.loadEnvFile(envPath);
    } catch (error) {
      console.warn("Could not load .env:", (error as Error).message);
    }
  }
}
loadEnv();

const root = process.cwd();
const outDir = path.join(root, "showcase/public/covers");
fs.mkdirSync(outDir, { recursive: true });

const token = process.env.CLOUDFLARE_API_TOKEN;
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!token || !accountId) {
  console.error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID must be set.");
  process.exit(1);
}

const model = process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell";
const db = new Database(path.join(root, "data/curioread.db"), { readonly: true });

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}
const force = process.argv.includes("--force");
const all = process.argv.includes("--all");
const limit = Number(arg("limit") ?? (all ? 999999 : 1));
const concurrency = Math.max(1, Number(arg("concurrency") ?? 1));
const delayMs = Number(arg("delay-ms") ?? 1000);

const rows = db.prepare("SELECT slug, title, category FROM articles ORDER BY published_at DESC, id DESC").all() as {
  slug: string;
  title: string;
  category: string;
}[];

async function generateOne(slug: string, title: string, category: string) {
  const outPath = path.join(outDir, `${slug}.jpg`);
  if (!force && fs.existsSync(outPath)) {
    console.log(`skip (exists): ${slug}`);
    return;
  }
  const prompt = `${title}. Clean editorial illustration for a reading article about ${category}, modern magazine style, soft colors, no text, no watermark.`;
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${slug}: ${res.status} ${text.slice(0, 300)}`);
  }
  const contentType = res.headers.get("content-type") || "";
  let buf: Buffer;
  if (contentType.includes("application/json")) {
    const json = await res.json() as { result?: { image?: string } | string; image?: string };
    const b64 =
      (typeof json.result === "object" && json.result?.image) ||
      (typeof json.result === "string" ? json.result : null) ||
      json.image ||
      null;
    if (!b64) throw new Error(`${slug}: no image in JSON response`);
    buf = Buffer.from(b64, "base64");
  } else {
    buf = Buffer.from(await res.arrayBuffer());
  }
  fs.writeFileSync(outPath, buf);
  console.log(`generated: ${slug} (${buf.length} bytes)`);
}

const targets = rows.slice(0, limit);

async function runPool(items: typeof targets, size: number) {
  let i = 0;
  const workers = Array.from({ length: size }, async () => {
    while (i < items.length) {
      const idx = i++;
      const r = items[idx];
      try {
        await generateOne(r.slug, r.title, r.category);
      } catch (e) {
        console.error((e as Error).message);
      }
      if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  });
  await Promise.all(workers);
}

runPool(targets, concurrency)
  .then(() => {
    db.close();
    console.log(`Done. Processed ${targets.length} articles.`);
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
