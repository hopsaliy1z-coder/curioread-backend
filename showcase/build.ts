import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { coverSvg } from "../lib/covers";
import { CATEGORIES, LEVELS, LEVEL_INFO, SLOGAN } from "../lib/constants";

const root = process.cwd();
const outDir = path.join(root, "showcase/public");
fs.mkdirSync(path.join(outDir, "covers"), { recursive: true });
fs.mkdirSync(path.join(outDir, "fonts"), { recursive: true });

const db = new Database(path.join(root, "data/curioread.db"), { readonly: true });
const parseJson = <T>(raw: unknown, fallback: T): T => {
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
};

const rows = db.prepare("SELECT * FROM articles ORDER BY published_at DESC, id DESC").all() as Record<string, unknown>[];
const articles = rows.map((row) => {
  const id = Number(row.id);
  const versions: Record<string, { body: string; wordCount: number; readingMinutes: number }> = {};
  for (const v of db.prepare("SELECT level, body, word_count, reading_minutes FROM article_versions WHERE article_id = ? ORDER BY level").all(id) as {
    level: string;
    body: string;
    word_count: number;
    reading_minutes: number;
  }[]) {
    versions[v.level] = { body: v.body, wordCount: v.word_count, readingMinutes: v.reading_minutes };
  }
  const vocab = (
    db
      .prepare(
        `SELECT w.id, w.word, w.word_key, w.definitions, w.example
         FROM article_words aw JOIN words w ON w.id = aw.word_id
         WHERE aw.article_id = ? ORDER BY aw.position`,
      )
      .all(id) as { id: number; word: string; word_key: string; definitions: string; example: string }[]
  ).map((w) => ({
    id: w.id,
    word: w.word,
    wordKey: w.word_key,
    definitions: parseJson<Record<string, string>>(w.definitions, {}),
    example: w.example,
  }));
  const quiz = (
    db
      .prepare("SELECT id, position, question, options, answer_index, explanation FROM quizzes WHERE article_id = ? ORDER BY position")
      .all(id) as { id: number; position: number; question: string; options: string; answer_index: number; explanation: string }[]
  ).map((q) => ({
    id: q.id,
    position: q.position,
    question: q.question,
    options: parseJson<string[]>(q.options, []),
    answerIndex: q.answer_index,
    explanation: q.explanation,
  }));
  const sourceUrls = parseJson<string[]>(row.source_urls, []);
  const slug = String(row.slug);
  fs.writeFileSync(
    path.join(outDir, "covers", `${slug}.svg`),
    coverSvg(String(row.category), Number(row.cover_seed), String(row.title)),
  );
  return {
    id,
    slug,
    title: String(row.title),
    summary: String(row.summary),
    category: String(row.category),
    kind: String(row.kind),
    coverSeed: Number(row.cover_seed),
    readingMinutes: Number(row.reading_minutes),
    publishedAt: String(row.published_at),
    sourceUrls,
    cover: fs.existsSync(path.join(outDir, "covers", `${slug}.jpg`))
      ? `covers/${encodeURIComponent(slug)}.jpg`
      : fs.existsSync(path.join(outDir, "covers", `${slug}.png`))
        ? `covers/${encodeURIComponent(slug)}.png`
        : `covers/${encodeURIComponent(slug)}.svg`,
    versions,
    vocab,
    quiz,
  };
});

const data = {
  generatedAt: new Date().toISOString(),
  totalArticles: articles.length,
  categories: CATEGORIES,
  levels: LEVELS,
  levelInfo: LEVEL_INFO,
  slogan: SLOGAN,
  articles,
};
fs.writeFileSync(path.join(outDir, "data.json"), JSON.stringify(data));

// Fonts from the main app so the showcase stays visually identical.
const fontSources: [string, string][] = [
  ["node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2", "fraunces-latin-wght-normal.woff2"],
  ["node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2", "manrope-latin-wght-normal.woff2"],
];
for (const [from, to] of fontSources) {
  fs.copyFileSync(path.join(root, from), path.join(outDir, "fonts", to));
}
fs.copyFileSync(path.join(root, "app/icon.svg"), path.join(outDir, "icon.svg"));

const fontCss = `@font-face {
  font-family: "Fraunces Variable";
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url("/fonts/fraunces-latin-wght-normal.woff2") format("woff2-variations");
}
@font-face {
  font-family: "Manrope Variable";
  font-style: normal;
  font-display: swap;
  font-weight: 200 800;
  src: url("/fonts/manrope-latin-wght-normal.woff2") format("woff2-variations");
}
`;
const css = [
  fontCss,
  fs.readFileSync(path.join(root, "app/globals.css"), "utf8"),
  fs.readFileSync(path.join(root, "app/article.css"), "utf8"),
  fs.readFileSync(path.join(root, "app/pages.css"), "utf8"),
  fs.readFileSync(path.join(root, "showcase/extra.css"), "utf8"),
].join("\n\n");
fs.writeFileSync(path.join(outDir, "showcase.css"), css);

const totalBytes = fs.readdirSync(path.join(outDir, "covers")).reduce((sum, f) => sum + fs.statSync(path.join(outDir, "covers", f)).size, 0);
console.log(`Built showcase assets: ${articles.length} articles, ${(fs.statSync(path.join(outDir, "data.json")).size / 1024).toFixed(0)} KB data, ${(totalBytes / 1024).toFixed(0)} KB covers, ${(css.length / 1024).toFixed(0)} KB css.`);
db.close();
