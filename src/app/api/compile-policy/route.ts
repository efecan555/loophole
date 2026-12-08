import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPolicy } from "@/engine/solver";
import {
  GeminiUpstreamError,
  MissingApiKeyError,
  callGeminiJson,
} from "@/lib/gemini";
import {
  COMPILE_SYSTEM_PROMPT,
  buildCompileUserPrompt,
} from "@/lib/policy-prompts";
import {
  CompileLlmOutputSchema,
  CompilePolicyRequestSchema,
  MAX_POLICY_TEXT_CHARS,
  validateModelConsistency,
} from "@/lib/policy-schemas";
import { checkIpRateLimit } from "@/lib/rate-limit";

const CompileSuccessResponseSchema = z.object({
  title: z.string(),
  domain: z.string(),
  subtitle: z.string(),
  clauses: CompileLlmOutputSchema.shape.clauses,
  model: CompileLlmOutputSchema.shape.model,
  verification: z.custom<ReturnType<typeof verifyPolicy>>(),
  attempts: z.number().int().positive(),
});

function validateCompiledPayload(raw: unknown):
  | { ok: true; data: z.infer<typeof CompileLlmOutputSchema> }
  | { ok: false; error: string } {
  const parsed = CompileLlmOutputSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("; ");
    return { ok: false, error: `Schema validation failed: ${issues}` };
  }

  const consistencyErrors = validateModelConsistency(parsed.data.model, {
    requireLegitimateFlows: true,
  });
  if (consistencyErrors.length > 0) {
    return { ok: false, error: consistencyErrors.join(" ") };
  }

  const verification = verifyPolicy(parsed.data.model);
  if (
    verification.status !== "UNMODELABLE" &&
    verification.flowResults.some((f) => !f.passed)
  ) {
    const failed = verification.flowResults
      .filter((f) => !f.passed)
      .map((f) => `${f.id}: ${f.failureReason ?? "expectedCheck failed"}`)
      .join("; ");
    return {
      ok: false,
      error: `Compiled legitimateFlows failed on initial model (${failed}). Fix initial values, actions, or expectedCheck.`,
    };
  }

  return { ok: true, data: parsed.data };
}

export async function POST(request: Request) {
  const rate = checkIpRateLimit(request);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Rate limit exceeded (max 15 requests per minute). Please wait before retrying.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const rawText =
    body && typeof body === "object" && "policyText" in body
      ? (body as { policyText?: unknown }).policyText
      : undefined;
  if (
    typeof rawText !== "string" ||
    rawText.trim().length === 0 ||
    rawText.length > MAX_POLICY_TEXT_CHARS
  ) {
    return NextResponse.json(
      { error: "Policy text must be non-empty and at most 5000 characters." },
      { status: 400 },
    );
  }

  const reqParsed = CompilePolicyRequestSchema.safeParse(body);
  if (!reqParsed.success) {
    return NextResponse.json(
      { error: reqParsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 },
    );
  }

  const { policyText } = reqParsed.data;
  let feedback: { rawOutput: string; error: string } | undefined;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const rawJson = await callGeminiJson({
        systemPrompt: COMPILE_SYSTEM_PROMPT,
        userPrompt: buildCompileUserPrompt(policyText, feedback),
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      });

      const validation = validateCompiledPayload(rawJson);
      if (validation.ok) {
        const verification = verifyPolicy(validation.data.model);
        const responsePayload = CompileSuccessResponseSchema.parse({
          title: validation.data.title ?? "Custom Policy Audit",
          domain: validation.data.domain ?? "Custom Policy",
          subtitle:
            validation.data.subtitle ??
            "Compiled from natural-language policy via Gemini Flash Lite",
          clauses: validation.data.clauses,
          model: validation.data.model,
          verification,
          attempts: attempt,
        });
        return NextResponse.json(responsePayload, { status: 200 });
      }

      feedback = {
        rawOutput: JSON.stringify(rawJson).slice(0, 4000),
        error: validation.error,
      };
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        return NextResponse.json({ error: err.message }, { status: 503 });
      }
      if (err instanceof GeminiUpstreamError) {
        return NextResponse.json(
          { error: err.message },
          { status: err.statusCode >= 500 ? 502 : err.statusCode },
        );
      }
      return NextResponse.json(
        { error: "Unexpected error compiling policy." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json(
    {
      error:
        feedback?.error ??
        "Failed to compile a valid State Machine DSL after retry.",
    },
    { status: 422 },
  );
}
