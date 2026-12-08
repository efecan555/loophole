export class MissingApiKeyError extends Error {
  constructor() {
    super(
      "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to .env.local and restart the server.",
    );
    this.name = "MissingApiKeyError";
  }
}

export class GeminiUpstreamError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = "GeminiUpstreamError";
    this.statusCode = statusCode;
  }
}

interface GeminiCandidatePart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    finishReason?: string;
    content?: {
      parts?: GeminiCandidatePart[];
    };
  }>;
  error?: {
    message?: string;
    code?: number;
  };
}

const PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite";
const RETRY_DELAYS_MS = [0, 1200, 2500] as const;
const DEFAULT_MAX_OUTPUT_TOKENS = 8192;

export function stripMarkdownJsonFences(raw: string): string {
  const withoutFences = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/```(?:json)?/gi, "")
    .trim();

  const firstBrace = withoutFences.indexOf("{");
  const lastBrace = withoutFences.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return withoutFences.slice(firstBrace, lastBrace + 1).trim();
  }
  return withoutFences;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface GeminiJsonRequestOptions {
  systemPrompt: string;
  userPrompt: string;
  maxOutputTokens?: number;
  responseMimeType?: "application/json";
}

async function requestModel(
  modelId: string,
  apiKey: string,
  options: GeminiJsonRequestOptions,
): Promise<
  { ok: true; data: unknown } | { ok: false; status: number; message: string }
> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`;
  const maxOutputTokens = options.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS;
  const responseMimeType = options.responseMimeType ?? "application/json";

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: options.userPrompt }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens,
          responseMimeType,
        },
      }),
      cache: "no-store",
    });
  } catch (err) {
    const detail =
      err instanceof Error ? err.message : "Network request failed";
    throw new GeminiUpstreamError(
      `Unable to reach Gemini API (${detail}).`,
      502,
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | GeminiResponsePayload
    | null;
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message:
        payload?.error?.message ??
        `Gemini API returned HTTP ${response.status}`,
    };
  }

  const candidate = payload?.candidates?.[0];
  const text = candidate?.content?.parts
    ?.filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new GeminiUpstreamError("Gemini returned an empty response body.");
  }

  const jsonText = stripMarkdownJsonFences(text);
  try {
    return { ok: true, data: JSON.parse(jsonText) };
  } catch {
    const truncatedHint =
      candidate?.finishReason === "MAX_TOKENS"
        ? ` (output truncated at maxOutputTokens=${maxOutputTokens})`
        : "";
    throw new GeminiUpstreamError(
      `Gemini returned invalid JSON${truncatedHint}: ${jsonText.slice(0, 220)}`,
    );
  }
}

export async function callGeminiJson(
  options: GeminiJsonRequestOptions,
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingApiKeyError();
  }

  let lastError: { status: number; message: string } | null = null;
  for (let i = 0; i < RETRY_DELAYS_MS.length; i++) {
    if (RETRY_DELAYS_MS[i] > 0) await sleep(RETRY_DELAYS_MS[i]);
    const res = await requestModel(PRIMARY_GEMINI_MODEL, apiKey, options);
    if (res.ok) return res.data;

    lastError = { status: res.status, message: res.message };
    const isTransient = res.status === 429 || res.status === 503;
    if (!isTransient) break;
  }

  throw new GeminiUpstreamError(
    lastError?.message ?? "Gemini API request failed.",
    lastError?.status ?? 502,
  );
}
