import { NextResponse } from "next/server";
import { z } from "zod";
import { runLegitimateFlows, verifyPolicy } from "@/engine/solver";
import type { PolicyModel, VerificationResult } from "@/engine/types";
import {
  GeminiUpstreamError,
  MissingApiKeyError,
  callGeminiJson,
} from "@/lib/gemini";
import {
  PATCH_SYSTEM_PROMPT,
  buildPatchUserPrompt,
} from "@/lib/policy-prompts";
import {
  MAX_POLICY_TEXT_CHARS,
  PatchAttemptLogSchema,
  PatchLlmOutputSchema,
  PatchPolicyRequestSchema,
  validateModelConsistency,
} from "@/lib/policy-schemas";
import { checkIpRateLimit } from "@/lib/rate-limit";

type AttemptLog = z.infer<typeof PatchAttemptLogSchema>;

const PatchSuccessResponseSchema = z.object({
  success: z.literal(true),
  patchedPolicyText: z.string(),
  addedClause: PatchLlmOutputSchema.shape.addedClause,
  patchRationale: z.string(),
  patchedModel: PatchLlmOutputSchema.shape.patchedModel,
  verification: z.custom<VerificationResult>(),
  attemptLogs: z.array(PatchAttemptLogSchema).min(1),
});

const PatchFailureResponseSchema = z.object({
  success: z.literal(false),
  error: z.string(),
  attemptLogs: z.array(PatchAttemptLogSchema),
  lastVerification: z.custom<VerificationResult>().nullable(),
});

const MAX_PATCH_ATTEMPTS = 3;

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

  const reqParsed = PatchPolicyRequestSchema.safeParse(body);
  if (!reqParsed.success) {
    return NextResponse.json(
      { error: reqParsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 },
    );
  }

  const { policyText, model, exploitWitness } = reqParsed.data;
  const attemptLogs: AttemptLog[] = [];
  const feedbackHistory: string[] = [];
  let lastVerification: VerificationResult | null = null;

  for (let attempt = 1; attempt <= MAX_PATCH_ATTEMPTS; attempt++) {
    try {
      const rawJson = await callGeminiJson({
        systemPrompt: PATCH_SYSTEM_PROMPT,
        userPrompt: buildPatchUserPrompt({
          policyText,
          model,
          exploitWitness,
          feedbackHistory,
        }),
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      });

      const parsed = PatchLlmOutputSchema.safeParse(rawJson);
      if (!parsed.success) {
        const msg = parsed.error.issues
          .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
          .join("; ");
        attemptLogs.push({ attempt, status: "SCHEMA_ERROR", detail: msg });
        feedbackHistory.push(`Attempt ${attempt} schema error: ${msg}`);
        continue;
      }

      const candidateModel: PolicyModel = {
        ...parsed.data.patchedModel,
        legitimateFlows: model.legitimateFlows,
      };

      const consistency = validateModelConsistency(candidateModel, {
        requireLegitimateFlows: model.legitimateFlows.length > 0,
      });
      if (consistency.length > 0) {
        const msg = consistency.join(" ");
        attemptLogs.push({
          attempt,
          status: "SCHEMA_ERROR",
          addedClauseText: parsed.data.addedClause.text,
          detail: msg,
        });
        feedbackHistory.push(`Attempt ${attempt} consistency error: ${msg}`);
        continue;
      }

      const verification = verifyPolicy(candidateModel);
      const originalFlows = runLegitimateFlows(candidateModel);
      const allOriginalFlowsPass = originalFlows.every((f) => f.passed);
      lastVerification = verification;

      if (verification.status === "EXPLOIT_FOUND" && verification.witness) {
        const loopDesc = verification.witness.loopSteps
          .map((s) => `${s.actionId}[${s.clauseRef}]`)
          .join(" -> ");
        const gains = verification.witness.valueAssetGains
          .map((g) => `+${g.delta} ${g.varName}`)
          .join(", ");
        const detail = `Exploit still reachable (${gains}): ${loopDesc}`;
        attemptLogs.push({
          attempt,
          status: "EXPLOIT_REMAINING",
          addedClauseText: parsed.data.addedClause.text,
          detail,
          statesExplored: verification.statesExplored,
          maxDepthReached: verification.maxDepthReached,
        });
        feedbackHistory.push(
          `Attempt ${attempt} failed: ${detail}. Proposed clause "${parsed.data.addedClause.text}" did not block this loop.`,
        );
        continue;
      }

      if (!allOriginalFlowsPass) {
        const failedDesc = originalFlows
          .filter((f) => !f.passed)
          .map((f) => `"${f.label}": ${f.failureReason ?? "assertion failed"}`)
          .join("; ");
        const detail = `Legitimate user flow broken: ${failedDesc}`;
        attemptLogs.push({
          attempt,
          status: "FLOW_REGRESSION",
          addedClauseText: parsed.data.addedClause.text,
          detail,
          statesExplored: verification.statesExplored,
          maxDepthReached: verification.maxDepthReached,
        });
        feedbackHistory.push(
          `Attempt ${attempt} blocked normal users (${detail}). Do not break legitimate customer actions.`,
        );
        continue;
      }

      attemptLogs.push({
        attempt,
        status: "SOLVER_CLEAN",
        addedClauseText: parsed.data.addedClause.text,
        detail: `${verification.sealText} · ${originalFlows.length}/${originalFlows.length} flows PASS`,
        statesExplored: verification.statesExplored,
        maxDepthReached: verification.maxDepthReached,
      });

      const successPayload = PatchSuccessResponseSchema.parse({
        success: true,
        patchedPolicyText: parsed.data.patchedPolicyText,
        addedClause: parsed.data.addedClause,
        patchRationale: parsed.data.patchRationale,
        patchedModel: candidateModel,
        verification,
        attemptLogs,
      });
      return NextResponse.json(successPayload, { status: 200 });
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
        { error: "Unexpected error patching policy." },
        { status: 500 },
      );
    }
  }

  const failurePayload = PatchFailureResponseSchema.parse({
    success: false,
    error:
      "Closed-loop verification could not find a clean patch within 3 attempts.",
    attemptLogs,
    lastVerification,
  });
  return NextResponse.json(failurePayload, { status: 422 });
}
