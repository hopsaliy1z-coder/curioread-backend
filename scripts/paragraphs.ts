import fs from "node:fs";
import path from "node:path";

/** One-off maintenance script: adds calm paragraph breaks to existing versions that were saved as one block. */
const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // ignore
  }
}

const { getDb } = await import("../lib/db");
const { ensureParagraphs, countWords } = await import("../lib/levels");
const db = getDb();
const rows = db.prepare("SELECT id, article_id, level, body, word_count FROM article_versions").all() as {
  id: number;
  article_id: number;
  level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  body: string;
  word_count: number;
}[];
const before = rows.map((r) => r.body);
const update = db.prepare("UPDATE article_versions SET body = ?, word_count = ? WHERE id = ?");
let changed = 0;
const tx = db.transaction(() => {
  for (const row of rows) {
    const next = ensureParagraphs(row.body, row.level);
    if (next !== row.body) {
      update.run(next, countWords(next), row.id);
      changed += 1;
    }
  }
});
tx();
const after = db.prepare("SELECT body FROM article_versions").all() as { body: string }[];
const paragraphs = after.map((r) => r.body.split(/\n\s*\n/).filter(Boolean).length);
const wordsUnchanged = rows.every((r, i) => countWords(before[i]) === countWords(r.body));
console.log(
  `Formatted ${changed}/${rows.length} versions. Paragraphs per version: min ${Math.min(...paragraphs)}, max ${Math.max(...paragraphs)}. Word counts preserved: ${wordsUnchanged}.`,
);
