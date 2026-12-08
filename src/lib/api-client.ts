import type {
  DominanceWitness,
  PolicyClause,
  PolicyModel,
  VerificationResult,
} from "@/engine/types";
import type { PatchAttemptLog } from "@/components/PatchAttemptLogPanel";

export interface CompilePolicyApiSuccess {
  title: string;
  domain: string;
  subtitle: string;
  clauses: PolicyClause[];
  model: PolicyModel;
  verification: VerificationResult;
  attempts: number;
}

export interface PatchPolicyApiSuccess {
  success: true;
  patchedPolicyText: string;
  addedClause: {
    ref: string;
    text: string;
    replacesClauseRef?: string;
  };
  patchRationale: string;
  patchedModel: PolicyModel;
  verification: VerificationResult;
  attemptLogs: PatchAttemptLog[];
}

export class ApiRequestError extends Error {
  attemptLogs?: PatchAttemptLog[];
  constructor(message: string, attemptLogs?: PatchAttemptLog[]) {
    super(message);
    this.name = "ApiRequestError";
    this.attemptLogs = attemptLogs;
  }
}

export async function compilePolicyApi(
  policyText: string,
): Promise<CompilePolicyApiSuccess> {
  const res = await fetch("/api/compile-policy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ policyText }),
  });

  const data = (await res.json().catch(() => null)) as
    | (CompilePolicyApiSuccess & { error?: string })
    | null;

  if (!res.ok || !data) {
    throw new ApiRequestError(
      data?.error ?? `Compilation failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export async function patchPolicyApi(params: {
  policyText: string;
  model: PolicyModel;
  exploitWitness: DominanceWitness;
}): Promise<PatchPolicyApiSuccess> {
  const res = await fetch("/api/patch-policy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => null)) as
    | (PatchPolicyApiSuccess & {
        error?: string;
        attemptLogs?: PatchAttemptLog[];
      })
    | null;

  if (!res.ok || !data || !("success" in data) || !data.success) {
    throw new ApiRequestError(
      data?.error ?? `Closed-loop patching failed (HTTP ${res.status}).`,
      data?.attemptLogs,
    );
  }
  return data;
}
