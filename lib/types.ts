import type { CategorySlug, Level } from "./constants";
import type { DefinitionMap } from "./levels";

export type ArticleKind = "seed" | "current" | "evergreen";

export interface ArticleSummaryDTO {
  id: number;
  slug: string;
  title: string;
  summary: string;
  category: CategorySlug;
  kind: ArticleKind;
  coverSeed: number;
  readingMinutes: number;
  publishedAt: string;
  sourceUrls: string[];
}

export interface VocabDTO {
  id: number;
  word: string;
  wordKey: string;
  definitions: DefinitionMap;
  example: string;
  audioText: string;
}

export interface QuizDTO {
  id: number;
  position: number;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface ArticleVersionDTO {
  level: Level;
  body: string;
  wordCount: number;
  readingMinutes: number;
}

export interface ArticleDTO extends ArticleSummaryDTO {
  versions: ArticleVersionDTO[];
  vocab: VocabDTO[];
  quiz: QuizDTO[];
}

export interface UserDTO {
  id: number;
  email: string;
  name: string;
  avatar: string;
  bio: string;
  readingLevel: Level;
  dailyGoal: number;
  favoriteCategories: CategorySlug[];
  reminderTime: string;
  notifyDaily: boolean;
  notifyStreak: boolean;
  theme: "light" | "dark" | "system";
  autoSaveWords: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export interface UserStateDTO {
  saved: boolean;
  lastLevel: Level;
  position: number;
  progress: number;
  completed: boolean;
  lastReadAt: string | null;
}

export interface HistoryItemDTO extends ArticleSummaryDTO {
  saved: boolean;
  lastLevel: Level;
  position: number;
  progress: number;
  completed: boolean;
  firstReadAt: string;
  lastReadAt: string;
}

export interface HistoryStatsDTO {
  articlesRead: number;
  completed: number;
  minutes: number;
  todayMinutes: number;
  topCategory: { slug: string; name: string; count: number } | null;
  thisWeek: number;
  streak: number;
  totalWords: number;
  badges: { id: string; name: string; description: string; earned: boolean; icon: string }[];
  levelSuggestion: { level: Level; message: string } | null;
}

export interface UserWordDTO {
  id: number;
  wordId: number;
  word: string;
  wordKey: string;
  definitions: DefinitionMap;
  example: string;
  status: "new" | "learning" | "known";
  note: string;
  sourceArticleId: number | null;
  sourceTitle: string | null;
  sourceSlug: string | null;
  sourceCategory: string | null;
  savedAt: string;
  dueAt: string;
  intervalDays: number;
  repetitions: number;
}

export interface FlashcardDTO {
  id: number;
  wordId: number;
  word: string;
  definitions: DefinitionMap;
  example: string;
  status: "new" | "learning" | "known";
  dueAt: string;
  repetitions: number;
}

export interface ApiError {
  error: string;
  code?: string;
  retryAfter?: number;
}
