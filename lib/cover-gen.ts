import fs from "node:fs";
import path from "node:path";

export async function generateCover(slug: string, title: string, category: string): Promise<boolean> {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !accountId) {
    return false;
  }
  const model = process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell";
  const outDir = path.join(process.cwd(), "showcase/public/covers");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${slug}.jpg`);
  const prompt = `${title}. Clean editorial illustration for a reading article about ${category}, modern magazine style, soft colors, no text, no watermark.`;
  try {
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
      console.warn(`cover-gen failed for ${slug}: ${res.status} ${text.slice(0, 200)}`);
      return false;
    }
    const contentType = res.headers.get("content-type") || "";
    let buf: Buffer;
    if (contentType.includes("application/json")) {
      const json = (await res.json()) as { result?: { image?: string } | string; image?: string };
      const b64 =
        (typeof json.result === "object" && json.result?.image) ||
        (typeof json.result === "string" ? json.result : null) ||
        json.image ||
        null;
      if (!b64) {
        console.warn(`cover-gen: no image in response for ${slug}`);
        return false;
      }
      buf = Buffer.from(b64, "base64");
    } else {
      buf = Buffer.from(await res.arrayBuffer());
    }
    fs.writeFileSync(outPath, buf);
    return true;
  } catch (error) {
    console.warn(`cover-gen error for ${slug}:`, (error as Error).message);
    return false;
  }
}
