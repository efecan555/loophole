import { z } from "zod";
import type { PolicyModel } from "@/engine/types";

export const ComparisonOpSchema = z.enum([">=", "<=", ">", "<", "=="]);
export const EffectOpSchema = z.enum(["add", "sub", "set"]);

export const VariableDefSchema = z
  .object({
    initial: z.number().finite(),
    min: z.number().finite(),
    max: z.number().finite(),
    unit: z.string().min(1).max(32).optional(),
    isValueAsset: z.boolean().optional(),
  })
  .refine((v) => v.min <= v.initial && v.initial <= v.max, {
    message: "Variable initial value must satisfy min <= initial <= max",
  });

function normalizeExpr(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const obj = raw as Record<string, unknown>;
  const varName = obj.var ?? obj.variable ?? obj.name;
  const rawVal = obj.value ?? obj.val ?? obj.amount ?? obj.target ?? obj.num;
  const numVal =
    typeof rawVal === "string" && rawVal.trim() !== "" && !Number.isNaN(Number(rawVal))
      ? Number(rawVal)
      : rawVal;
  return { ...obj, var: varName, value: numVal };
}

export const ConditionSchema = z.preprocess(
  normalizeExpr,
  z.object({
    var: z.string().min(1),
    op: ComparisonOpSchema,
    value: z.number().finite(),
  }),
);

export const EffectSchema = z.preprocess(
  normalizeExpr,
  z.object({
    var: z.string().min(1),
    op: EffectOpSchema,
    value: z.number().finite(),
  }),
);

export const PolicyActionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  clauseRef: z.string().min(1),
  conditions: z.array(ConditionSchema),
  effects: z.array(EffectSchema).min(1),
});

export const LegitimateFlowSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  actionSequence: z.array(z.string().min(1)).min(1),
  expectedCheck: z.array(ConditionSchema).min(1),
});

export const UnmodelableClauseSchema = z.object({
  text: z.string().min(1),
  reason: z.string().min(1),
});

export const PolicyModelSchema = z.object({
  variables: z.record(z.string().min(1), VariableDefSchema),
  actions: z.array(PolicyActionSchema),
  legitimateFlows: z.array(LegitimateFlowSchema),
  unmodelableClauses: z.array(UnmodelableClauseSchema).optional(),
});

export const PolicyClauseSchema = z.object({
  ref: z.string().min(1),
  text: z.string().min(1),
  unmodelable: z.boolean().optional(),
});

export const MAX_POLICY_TEXT_CHARS = 5000;

export const CompilePolicyRequestSchema = z.object({
  policyText: z
    .string()
    .trim()
    .min(1, "Policy text cannot be empty")
    .max(MAX_POLICY_TEXT_CHARS, "Policy text cannot exceed 5000 characters"),
});

export const CompileLlmOutputSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  domain: z.string().min(1).max(80).optional(),
  subtitle: z.string().min(1).max(240).optional(),
  clauses: z.array(PolicyClauseSchema).min(1),
  model: PolicyModelSchema,
});

const StateVectorSchema = z.record(z.string(), z.number().finite());

const TraceStepSchema = z.object({
  index: z.number().int().nonnegative(),
  phase: z.enum(["setup", "loop"]),
  actionId: z.string().min(1),
  actionLabel: z.string().min(1),
  clauseRef: z.string().min(1),
  stateBefore: StateVectorSchema,
  stateAfter: StateVectorSchema,
  deltas: z.record(z.string(), z.number().finite()),
});

export const DominanceWitnessSchema = z.object({
  setupSteps: z.array(TraceStepSchema),
  loopSteps: z.array(TraceStepSchema).min(1),
  stateA: StateVectorSchema,
  stateB: StateVectorSchema,
  stateAfterReplay: StateVectorSchema,
  netGain: z.record(z.string(), z.number().finite()),
  valueAssetGains: z.array(
    z.object({
      varName: z.string().min(1),
      delta: z.number().finite(),
      unit: z.string().optional(),
    }),
  ),
  replayVerified: z.boolean(),
});

export const PatchPolicyRequestSchema = z.object({
  policyText: z
    .string()
    .trim()
    .min(1, "Policy text cannot be empty")
    .max(MAX_POLICY_TEXT_CHARS, "Policy text cannot exceed 5000 characters"),
  model: PolicyModelSchema,
  exploitWitness: DominanceWitnessSchema,
});

export const PatchLlmOutputSchema = z.object({
  patchedPolicyText: z.string().min(1),
  addedClause: z.object({
    ref: z.string().min(1),
    text: z.string().min(1),
    replacesClauseRef: z.string().min(1).optional(),
  }),
  patchRationale: z.string().min(1),
  patchedModel: PolicyModelSchema,
});

export const PatchAttemptLogSchema = z.object({
  attempt: z.number().int().positive(),
  status: z.enum([
    "SOLVER_CLEAN",
    "EXPLOIT_REMAINING",
    "FLOW_REGRESSION",
    "SCHEMA_ERROR",
  ]),
  addedClauseText: z.string().optional(),
  detail: z.string(),
  statesExplored: z.number().int().nonnegative().optional(),
  maxDepthReached: z.number().int().nonnegative().optional(),
});

export function validateModelConsistency(
  model: PolicyModel,
  options: { requireLegitimateFlows?: boolean } = {},
): string[] {
  const errors: string[] = [];
  if ((model.unmodelableClauses?.length ?? 0) > 0) {
    return errors;
  }

  const varNames = new Set(Object.keys(model.variables));
  if (varNames.size === 0) {
    errors.push("Model must define at least one state variable.");
    return errors;
  }

  const hasValueAsset = Object.values(model.variables).some(
    (v) => v.isValueAsset === true,
  );
  if (!hasValueAsset) {
    errors.push(
      "At least one variable must have isValueAsset: true (e.g. cash, voucher, credit).",
    );
  }

  if (model.actions.length === 0) {
    errors.push("Modelable policy must define at least one transition action.");
  }

  const actionIds = new Set<string>();
  for (const action of model.actions) {
    if (actionIds.has(action.id)) {
      errors.push(`Duplicate action id "${action.id}".`);
    }
    actionIds.add(action.id);
    if (!action.clauseRef.trim()) {
      errors.push(`Action "${action.id}" is missing a clauseRef.`);
    }
    for (const cond of action.conditions) {
      if (!varNames.has(cond.var)) {
        errors.push(
          `Action "${action.id}" condition references unknown variable "${cond.var}".`,
        );
      }
    }
    for (const eff of action.effects) {
      if (!varNames.has(eff.var)) {
        errors.push(
          `Action "${action.id}" effect references unknown variable "${eff.var}".`,
        );
      }
    }
  }

  if (options.requireLegitimateFlows && model.legitimateFlows.length === 0) {
    errors.push(
      "Model must include 1-2 legitimateFlows to guard normal customer behavior.",
    );
  }

  for (const flow of model.legitimateFlows) {
    for (const actId of flow.actionSequence) {
      if (!actionIds.has(actId)) {
        errors.push(
          `Legitimate flow "${flow.id}" references unknown action "${actId}".`,
        );
      }
    }
    for (const chk of flow.expectedCheck) {
      if (!varNames.has(chk.var)) {
        errors.push(
          `Legitimate flow "${flow.id}" expectedCheck references unknown variable "${chk.var}".`,
        );
      }
    }
  }

  return errors;
}
