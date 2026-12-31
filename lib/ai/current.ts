import { getCategory, type CategorySlug } from "../constants";
import { logJob } from "../db";
import { geminiGenerate, extractJson } from "./gemini";
import { normalizeWordKey, slugify, type ResearchContext, type TopicRequest } from "./pipeline";
import { SEED_TOPICS } from "./topics";

interface RawTopicIdea {
  title?: string;
  angle?: string;
  keyFacts?: string[];
  facts?: string[];
  sourceUrls?: string[];
  publishedHint?: string;
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface HeadlineItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

/** A lightweight web search fallback: Google News RSS headlines for the last two weeks. */
export async function fetchNewsHeadlines(query: string, limit = 12): Promise<HeadlineItem[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(`${query} when:14d`)}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; CurioReadBot/1.0; +https://curioread.app)" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Google News RSS returned ${res.status}`);
  const xml = await res.text();
  const items: HeadlineItem[] = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const block of blocks.slice(0, limit)) {
    const pick = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
      return m ? decodeXml(m[1]) : "";
    };
    const title = pick("title");
    const link = pick("link");
    if (title && link) {
      const sourceMatch = block.match(/<source[^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/);
      items.push({
        title,
        link,
        pubDate: pick("pubDate"),
        source: sourceMatch ? decodeXml(sourceMatch[2]) : "",
      });
    }
  }
  return items;
}

function numberTokens(text: string): string[] {
  const found = text.match(/\b\d[\d.,]*(?:\s?(?:%|percent|million|billion|thousand|km|kilometres|kilometers|miles|years|metres|meters|feet))?/g) ?? [];
  return [...new Set(found.map((n) => n.trim()))];
}

function titleCaseCategory(category: CategorySlug): string {
  return getCategory(category)?.name ?? category;
}

function factsFromIdea(idea: RawTopicIdea, fallbackText: string): { facts: string[]; urls: string[] } {
  const facts = (idea.keyFacts ?? idea.facts ?? []).map((f) => String(f).trim()).filter(Boolean).slice(0, 10);
  const urls = (idea.sourceUrls ?? []).map((u) => String(u).trim()).filter((u) => /^https?:\/\//.test(u)).slice(0, 4);
  return { facts: facts.length ? facts : [fallbackText], urls };
}

/**
 * Step 1 of the daily job: find a fresh, interesting topic with Google Search grounding.
 * If the key's grounding quota is unavailable, fall back to live Google News RSS headlines
 * and let Gemini choose and summarise one story from those headlines.
 */
export async function discoverCurrentTopic(
  category: CategorySlug,
  usedTitles: string[],
  runDate: string,
): Promise<{ topic: TopicRequest; research: ResearchContext }> {
  const categoryName = titleCaseCategory(category);
  const avoid = usedTitles.slice(-80).map((t) => `- ${t}`).join("\n");
  const prompt = `Today is ${runDate}. Search the web for ONE fresh, genuinely fascinating ${categoryName} story published in the last 10 days that would make a great 5-minute CurioRead article for curious English learners (B1–C2).

Selection rules:
- Look for stories with a real spark of surprise: strange discoveries, hidden histories, counterintuitive research findings, clever inventions, remarkable people, animal or nature surprises, or a new explanation of how something works. The reader should finish and want to tell a friend.
- Avoid routine announcements, product launches, policy battles, stock-market news, and stories dominated by war, violent crime, elections, celebrity gossip, or distressing content.
- Pick a story with at least 3 concrete, checkable facts (names, places, numbers, dates) that a careful writer can explain simply, plus at least one vivid detail or human moment.
- It must be clearly different from every topic already used (listed below).
- Use reliable sources such as universities, research journals, museums, NASA/ESA, BBC, Reuters, AP, National Geographic, Nature, Science, Smithsonian, or well-known newspapers.

Already used topics:
${avoid || "(none yet)"}

Return ONLY valid JSON in this shape:
{
  "title": "a clear, engaging working headline (6–12 words)",
  "angle": "one or two sentences explaining the story and why it matters",
  "keyFacts": ["5 to 8 self-contained factual sentences, each with the specific names, numbers, dates or places from the sources", "..."],
  "sourceUrls": ["https://direct-link-1", "https://direct-link-2"]
}
The keyFacts are the only facts the writer will be allowed to use, so make them complete and accurate. Never invent a source URL.`;

  try {
    const result = await geminiGenerate({
      prompt,
      json: true,
      useSearch: true,
      temperature: 0.5,
      maxOutputTokens: 3000,
      attempts: 2,
      timeoutMs: 90_000,
    });
    const idea = extractJson<RawTopicIdea>(result.text);
    const groundedUrls = result.sources.map((s) => s.uri).filter((u) => /^https?:\/\//.test(u));
    let { facts, urls } = factsFromIdea(idea, result.text);
    if (urls.length < 2) urls = [...new Set([...urls, ...groundedUrls])].slice(0, 4);
    else if (groundedUrls.length) urls = [...new Set([...urls, ...groundedUrls.slice(0, 2)])].slice(0, 4);
    const title = String(idea.title ?? "").trim();
    if (!title || facts.length < 2 || urls.length === 0) throw new Error("Grounded topic discovery returned incomplete data");
    const researchText = facts.join("\n");
    const topic: TopicRequest = {
      title,
      category,
      angle: String(idea.angle ?? "").trim() || `A fresh ${categoryName} story.`,
      topicKey: `current:${runDate}:${slugify(title) || "story"}`,
      kind: "current",
    };
    logJob("info", `Current topic found with Google Search grounding: "${title}"`, { sources: urls, facts: facts.length });
    return {
      topic,
      research: { research: researchText, sourceUrls: urls, allowedNumbers: numberTokens(researchText), grounded: true },
    };
  } catch (error) {
    logJob("warn", "Google Search grounded topic discovery failed; falling back to live news headlines", {
      error: (error as Error).message.slice(0, 300),
    });
  }

  // Fallback: live Google News RSS headlines.
  const headlines = await fetchNewsHeadlines(categoryName, 12);
  if (headlines.length === 0) throw new Error(`No current ${categoryName} headlines found for topic discovery`);
  const headlineText = headlines.map((h, i) => `${i + 1}. ${h.title} (${h.pubDate || "recent"})`).join("\n");
  const pickPrompt = `Today is ${runDate}. From these live ${categoryName} news headlines, choose the single most fascinating, surprising story for a 5-minute English learner article. Prefer discoveries, oddities, hidden history, and stories with a vivid human detail. Avoid war, violent crime, elections, routine policy news, and celebrity gossip. Use only what the headlines state.

Headlines:
${headlineText}

Already used topics (do not choose these):
${avoid || "(none yet)"}

Return ONLY valid JSON:
{ "title": "clear working headline, 6–12 words", "angle": "1–2 sentences", "keyFacts": ["3 to 6 factual sentences based only on the chosen headline"], "chosenIndex": 1 }`;
  const picked = await geminiGenerate({ prompt: pickPrompt, json: true, temperature: 0.4, maxOutputTokens: 1500, attempts: 4 });
  const idea = extractJson<RawTopicIdea & { chosenIndex?: number }>(picked.text);
  const chosen = headlines[Math.max(0, Math.min(headlines.length - 1, Number(idea.chosenIndex ?? 1) - 1))];
  const title = String(idea.title ?? chosen.title).trim();
  const { facts } = factsFromIdea(idea, chosen.title);
  const researchText = `Live news headlines from Google News (${runDate}):\n${headlineText}\n\nChosen story and notes:\n${chosen.title}\n${facts.join("\n")}`;
  const urls = [...new Set([chosen.link, ...(idea.sourceUrls ?? [])].filter((u) => /^https?:\/\//.test(String(u))))].slice(0, 3);
  const topic: TopicRequest = {
    title,
    category,
    angle: String(idea.angle ?? "").trim() || `A fresh ${categoryName} story in the news.`,
    topicKey: `current:${runDate}:${slugify(title) || "story"}`,
    kind: "current",
  };
  return {
    topic,
    research: { research: researchText, sourceUrls: urls, allowedNumbers: numberTokens(researchText), grounded: false },
  };
}

const EXTRA_EVERGREEN: Record<CategorySlug, { title: string; angle: string }[]> = {
  science: [
    { title: "Why Ice Floats", angle: "The strange geometry of frozen water, and why life on Earth may depend on it." },
    { title: "The Science of a Rainbow", angle: "How sunlight, raindrops, and geometry paint colour across the sky." },
    { title: "Why We Yawn", angle: "What scientists know, and still do not know, about one of the body's most contagious actions." },
  ],
  nature: [
    { title: "How a Spider Builds a Web", angle: "The engineering, instinct, and patience behind an orb web." },
    { title: "The Hidden Life of a Puddle", angle: "A single rain puddle is a temporary world of tiny creatures and fast life cycles." },
    { title: "Why Birds Sing at Dawn", angle: "The dawn chorus, territory, and the surprising effort behind a morning song." },
  ],
  technology: [
    { title: "How Noise-Cancelling Headphones Work", angle: "A tiny microphone, a clever chip, and a wave that cancels its twin." },
    { title: "Why URLs Have Those Strange Characters", angle: "The hidden code that lets browsers find the right page." },
    { title: "How a Microwave Heats Food", angle: "Water molecules, invisible waves, and why some plates stay cool." },
  ],
  life: [
    { title: "Why Names Are Easy to Forget", angle: "What attention and memory research say about the moment a new name disappears." },
    { title: "The Quiet Power of a Routine", angle: "How small repeated rituals make busy days feel calmer and more manageable." },
    { title: "How to Listen Better", angle: "Everyday habits that help other people feel truly heard." },
  ],
  art: [
    { title: "Why Museums Put Some Paintings in the Dark", angle: "Light can destroy colour. Inside the careful science of caring for art." },
    { title: "The Art of the Book Cover", angle: "How a few square centimetres of design persuade us to pick up a book." },
    { title: "What Makes a Photograph Memorable", angle: "Light, timing, and framing: the quiet choices behind a picture that stays with us." },
  ],
  history: [
    { title: "How Public Libraries Began", angle: "From subscription rooms to free shelves for everyone: the long road to the modern library." },
    { title: "The First Weather Forecasts", angle: "Before satellites, a storm in the Atlantic could arrive with no warning. Then came the telegraph." },
    { title: "Why Weeks Have Seven Days", angle: "How an ancient rhythm of rest and work travelled across calendars and empires." },
  ],
  philosophy: [
    { title: "The Ship That Was Rebuilt Forever", angle: "Theseus' paradox, and what a very old thought experiment still teaches us about identity and change." },
    { title: "The Paradox of Tolerance", angle: "Karl Popper's famous argument about free speech, and why open societies cannot stay open by staying silent." },
    { title: "Why Stoics Practised Imagining the Worst", angle: "An ancient Roman exercise in calm: how premeditating loss can sharpen gratitude and courage." },
  ],
  psychology: [
    { title: "Why We Remember the Beginning and the End", angle: "The serial position effect: how the mind keeps first and last impressions and quietly drops the middle." },
    { title: "The Bystander Effect, Revisited", angle: "Why crowds sometimes freeze, when people do help, and what the famous 1964 case really showed." },
    { title: "Why Time Feels Faster as You Age", angle: "Novelty, memory, and attention: why a childhood summer seems endless and adult years blur together." },
  ],
  space: [
    { title: "Why the Moon Is Slowly Leaving Earth", angle: "Tides, a billion-year dance, and the quiet drift of our only natural satellite." },
    { title: "The Spacecraft That Took the Pale Blue Dot", angle: "Voyager 1's famous last look back at Earth, and how a tiny camera changed how we see ourselves." },
    { title: "Why Mars Is Red", angle: "Rust, ancient water, and the dusty iron minerals that gave the Red Planet its colour." },
  ],
};

function plainOverlap(a: string, b: string): number {
  const stop = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "how", "why", "what", "when", "that", "with", "is", "are", "its", "it"]);
  const wordsOf = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !stop.has(w)));
  const x = wordsOf(a);
  const y = wordsOf(b);
  if (!x.size || !y.size) return 0;
  return [...x].filter((w) => y.has(w)).length / Math.min(x.size, y.size);
}

/** Step 4 of the daily job: pick a timeless topic from the model's own knowledge. */
export async function proposeEvergreenTopic(
  category: CategorySlug,
  usedTitles: string[],
  runDate: string,
): Promise<TopicRequest> {
  const categoryName = titleCaseCategory(category);
  const avoid = usedTitles.slice(-90).map((t) => `- ${t}`).join("\n");
  const prompt = `Today is ${runDate}. Choose ONE timeless, evergreen topic for a CurioRead article in the category ${categoryName}. Draw only on well-established knowledge that will still be true and interesting in ten years. Do not use a recent news hook.

It must be clearly different from every topic already used:
${avoid || "(none yet)"}

Good topics feel like a secret someone is letting you in on: a surprising detail, a small human story, a strange fact that seems impossible at first, a vivid scene, or a hidden corner of knowledge. Aim for the kind of story a reader wants to tell a friend about. Avoid vague school-essay topics like "The importance of history" or "Why art matters". Prefer a specific story, invention, place, person, natural wonder, experiment, or idea, and make sure it has 3–5 solid facts that can be explained at six reading levels.

Return ONLY valid JSON:
{ "title": "a clear, engaging headline (6–12 words)", "angle": "one or two sentences on the story and why it fascinates", "keyPoints": ["3 to 6 well-established facts to include"] }`;
  const result = await geminiGenerate({ prompt, json: true, temperature: 0.9, maxOutputTokens: 1800, attempts: 4 });
  const idea = extractJson<RawTopicIdea>(result.text);
  let title = String(idea.title ?? "").trim();
  const angle = String(idea.angle ?? "").trim();
  if (!title || title.length < 5) throw new Error("Evergreen topic proposal returned no title");
  // If the model ignored the avoid list, try one of our backup evergreen ideas.
  if (plainOverlap(title, usedTitles.join(" ")) >= 0.7 || usedTitles.some((t) => plainOverlap(title, t) >= 0.7)) {
    const extras = EXTRA_EVERGREEN[category].filter((e) => !usedTitles.some((t) => plainOverlap(e.title, t) >= 0.6));
    if (extras.length === 0) throw new Error("No unused evergreen topic available");
    title = extras[0].title;
    return {
      title,
      category,
      angle: extras[0].angle,
      topicKey: `evergreen:${runDate}:${slugify(title)}`,
      kind: "evergreen",
    };
  }
  return {
    title,
    category,
    angle: angle || `A timeless ${categoryName} story.`,
    topicKey: `evergreen:${runDate}:${slugify(title)}`,
    kind: "evergreen",
  };
}

export function evergreenFallback(category: CategorySlug, usedTitles: string[], runDate: string): TopicRequest | null {
  const candidates = [
    ...EXTRA_EVERGREEN[category],
    ...SEED_TOPICS.filter((t) => t.category === category).map((t) => ({ title: t.title, angle: t.angle })),
  ];
  const unused = candidates.find((c) => !usedTitles.some((t) => plainOverlap(c.title, t) >= 0.6));
  if (!unused) return null;
  return {
    title: unused.title,
    category,
    angle: unused.angle,
    topicKey: `evergreen:${runDate}:${slugify(unused.title)}`,
    kind: "evergreen",
  };
}

export { normalizeWordKey };
