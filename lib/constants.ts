export const SITE_NAME = "CurioRead";
export const SLOGAN = "Curious minds, clear reading.";

export const CATEGORIES = [
  {
    slug: "science",
    name: "Science",
    tagline: "Big ideas, tested by evidence.",
    blurb: "Curiosity, experiments, and the rules that shape our world.",
    color: "#3E6B89",
  },
  {
    slug: "nature",
    name: "Nature",
    tagline: "Wild places and the lives inside them.",
    blurb: "Animals, forests, oceans, and the quiet work of the planet.",
    color: "#4F7A58",
  },
  {
    slug: "technology",
    name: "Technology",
    tagline: "The tools that change how we live.",
    blurb: "Inventions, digital life, and the people who build them.",
    color: "#6A5A8C",
  },
  {
    slug: "life",
    name: "Life",
    tagline: "Small shifts for a clearer everyday.",
    blurb: "Habits, feelings, friendship, and the art of being human.",
    color: "#B76E4B",
  },
  {
    slug: "art",
    name: "Art",
    tagline: "Stories made of color, sound, and light.",
    blurb: "Painters, musicians, makers, and the ideas they leave behind.",
    color: "#A24F67",
  },
  {
    slug: "history",
    name: "History",
    tagline: "The past, told like a story.",
    blurb: "Turning points, ordinary lives, and discoveries that echo today.",
    color: "#8A6A3B",
  },
  {
    slug: "philosophy",
    name: "Philosophy",
    tagline: "Big questions, examined with care.",
    blurb: "Ideas about truth, freedom, meaning, and how to live well.",
    color: "#4F6D6A",
  },
  {
    slug: "psychology",
    name: "Psychology",
    tagline: "The hidden machinery of the mind.",
    blurb: "Memory, emotion, bias, and the surprising reasons people do what they do.",
    color: "#8B5E9B",
  },
  {
    slug: "space",
    name: "Space",
    tagline: "Worlds beyond our own.",
    blurb: "Planets, stars, missions, and the strange physics of the cosmos.",
    color: "#2F4B7C",
  },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];
export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as CategorySlug[];

export function getCategory(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_INFO: Record<
  Level,
  { name: string; blurb: string; readers: string }
> = {
  A1: { name: "Starter", blurb: "Very short sentences. Everyday words.", readers: "Beginner" },
  A2: { name: "Explorer", blurb: "Simple sentences. Clear ideas.", readers: "Elementary" },
  B1: { name: "Reader", blurb: "Natural English. Some new words.", readers: "Intermediate" },
  B2: { name: "Confident", blurb: "Richer language. Longer ideas.", readers: "Upper intermediate" },
  C1: { name: "Fluent", blurb: "Nuanced style. Precise wording.", readers: "Advanced" },
  C2: { name: "Mastery", blurb: "Full range. Fine shades of meaning.", readers: "Proficient" },
};

export const LEVEL_ROTATION: Record<Level, Level | null> = {
  A1: null,
  A2: "A1",
  B1: "A2",
  B2: "B1",
  C1: "B2",
  C2: "C1",
};

export const DEFAULT_LEVEL: Level = "B1";

/** Day index since 1 January 2026 (UTC date). */
export function dayIndexForDate(date: Date): number {
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const origin = Date.UTC(2026, 0, 1);
  return Math.floor((day - origin) / 86_400_000);
}

export function rotationIndexForDate(date: Date): number {
  const days = dayIndexForDate(date);
  return ((days % CATEGORIES.length) + CATEGORIES.length) % CATEGORIES.length;
}

/** Every category gets one new article each day. */
export function categoriesForDate(_date: Date): CategorySlug[] {
  return [...CATEGORY_SLUGS];
}

/** Alternates fresh (web-researched) and timeless stories across categories and days. */
export function kindForCategoryIndex(date: Date, index: number): "current" | "evergreen" {
  const days = dayIndexForDate(date);
  return ((days + index) % 2 + 2) % 2 === 0 ? "current" : "evergreen";
}

export function dateKeyUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export const AVATARS = [
  { id: "ink", label: "Ink", bg: "#1B2A4A", fg: "#FAF7F0", glyph: "C" },
  { id: "amber", label: "Amber", bg: "#F4A23C", fg: "#1B2A4A", glyph: "A" },
  { id: "fern", label: "Fern", bg: "#4F7A58", fg: "#FAF7F0", glyph: "N" },
  { id: "plum", label: "Plum", bg: "#6A5A8C", fg: "#FAF7F0", glyph: "T" },
  { id: "rose", label: "Rose", bg: "#A24F67", fg: "#FAF7F0", glyph: "R" },
  { id: "clay", label: "Clay", bg: "#B76E4B", fg: "#FAF7F0", glyph: "L" },
  { id: "sea", label: "Sea", bg: "#3E6B89", fg: "#FAF7F0", glyph: "S" },
  { id: "sand", label: "Sand", bg: "#D9C7A3", fg: "#1B2A4A", glyph: "H" },
] as const;

export function avatarById(id: string | null | undefined) {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}

export const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
