export class GeminiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 0, code = "GEMINI_ERROR") {
    super(message);
    this.name = "GeminiError";
    this.status = status;
    this.code = code;
  }
}

export interface GeminiSource {
  title: string;
  uri: string;
}

export interface GeminiResult {
  text: string;
  sources: GeminiSource[];
  finishReason: string;
  usage: unknown;
}

export interface GeminiOptions {
  prompt: string;
  system?: string;
  useSearch?: boolean;
  json?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  /** Number of total attempts for temporary errors (429/5xx/network). */
  attempts?: number;
  /** Optional model override. */
  model?: string;
}

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.length > 10);
}

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
}

/** Flash-lite / preview models can skip the slow thinking pass; newer models may reject a zero budget. */
function supportsFastMode(model: string): boolean {
  return /gemini-3\.1-flash-lite|gemini-3-flash-preview/.test(model);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelayMs(res: Response | null, attempt: number): number {
  const header = res?.headers.get("retry-after");
  if (header) {
    const secs = Number(header);
    if (Number.isFinite(secs) && secs > 0) return Math.min(secs * 1000, 30_000);
  }
  return Math.min(2500 * 2 ** (attempt - 1), 25_000) + Math.floor(Math.random() * 800);
}

/**
 * Calls the Gemini generateContent REST API.
 * Google Search grounding is switched on with tools: [{ google_search: {} }].
 */
export async function geminiGenerate(options: GeminiOptions): Promise<GeminiResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GeminiError("GEMINI_API_KEY is not set", 0, "NO_KEY");
  const model = options.model || geminiModel();
  const attempts = Math.max(1, options.attempts ?? 4);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts: [{ text: options.prompt }] }],
    generationConfig: {
      temperature: options.temperature ?? 0.75,
      maxOutputTokens: options.maxOutputTokens ?? 9000,
      ...(options.json ? { responseMimeType: "application/json" } : {}),
      ...(supportsFastMode(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  };
  if (options.system) body.system_instruction = { parts: [{ text: options.system }] };
  if (options.useSearch) body.tools = [{ google_search: {} }];

  let lastError: GeminiError | null = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 180_000);
    let res: Response | null = null;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const raw = await res.text();
      if (!res.ok) {
        let message = raw.slice(0, 500);
        let statusText = "";
        try {
          const parsed = JSON.parse(raw);
          message = parsed?.error?.message ?? message;
          statusText = parsed?.error?.status ?? "";
        } catch {
          // keep raw message
        }
        const isQuota = res.status === 429 || statusText === "RESOURCE_EXHAUSTED";
        const retryable = isQuota || res.status >= 500 || res.status === 408;
        lastError = new GeminiError(
          `Gemini ${res.status}${statusText ? ` ${statusText}` : ""}: ${message}`,
          res.status,
          isQuota ? "QUOTA" : statusText || "HTTP_ERROR",
        );
        if (!retryable || attempt === attempts) break;
        // Grounding quota errors tend to persist; do not wait long for them.
        // Plain quota errors are usually short bursts, so back off a bit more gently between retries.
        const wait = options.useSearch && isQuota ? 2000 * attempt : isQuota ? Math.max(retryDelayMs(res, attempt), 4000 * attempt) : retryDelayMs(res, attempt);
        console.warn(`[gemini] ${lastError.message.slice(0, 180)} — retry ${attempt + 1}/${attempts} in ${Math.round(wait / 1000)}s`);
        await sleep(wait);
        continue;
      }
      const data = JSON.parse(raw) as {
        candidates?: {
          content?: { parts?: { text?: string; thought?: boolean }[] };
          finishReason?: string;
          groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
        }[];
        promptFeedback?: { blockReason?: string };
        usageMetadata?: unknown;
      };
      const candidate = data.candidates?.[0];
      if (!candidate) {
        const blocked = data.promptFeedback?.blockReason;
        throw new GeminiError(`Gemini returned no candidate${blocked ? ` (${blocked})` : ""}`, 200, "NO_CANDIDATE");
      }
      const text = (candidate.content?.parts ?? [])
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("")
        .trim();
      const seen = new Set<string>();
      const sources: GeminiSource[] = [];
      for (const chunk of candidate.groundingMetadata?.groundingChunks ?? []) {
        const uri = chunk.web?.uri;
        if (!uri || seen.has(uri)) continue;
        seen.add(uri);
        sources.push({ title: chunk.web?.title || uri, uri });
      }
      return {
        text,
        sources,
        finishReason: candidate.finishReason ?? "STOP",
        usage: data.usageMetadata ?? null,
      };
    } catch (error) {
      if (error instanceof GeminiError) {
        if (error.code === "NO_CANDIDATE") {
          lastError = error;
          if (attempt === attempts) break;
          await sleep(1500 * attempt);
          continue;
        }
        throw error;
      }
      const aborted = (error as Error)?.name === "AbortError";
      lastError = new GeminiError(
        aborted ? `Gemini request timed out after ${Math.round((options.timeoutMs ?? 180_000) / 1000)}s` : `Gemini network error: ${(error as Error)?.message}`,
        0,
        aborted ? "TIMEOUT" : "NETWORK",
      );
      if (attempt === attempts) break;
      await sleep(2000 * attempt);
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError ?? new GeminiError("Gemini request failed", 0, "UNKNOWN");
}

/** Pulls the first JSON object out of a model reply, even if it is wrapped in markdown fences. */
export function extractJson<T = unknown>(text: string): T {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model output");
  }
  let slice = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(slice) as T;
  } catch {
    // Common small repairs: trailing commas and smart quotes around keys.
    slice = slice.replace(/,\s*([}\]])/g, "$1").replace(/[\u201C\u201D]/g, '"');
    return JSON.parse(slice) as T;
  }
}
