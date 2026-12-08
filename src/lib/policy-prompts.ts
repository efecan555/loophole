import type { DominanceWitness, PolicyModel } from "@/engine/types";

export const COMPILE_SYSTEM_PROMPT = `You are a formal methods compiler for LOOPHOLE, a bounded model checker for countable transaction policies (promos, loyalty points, refunds, game economies).
Compile English policy text into a strict deterministic State Machine DSL JSON object.

RULES:
1. HONEST BOUNDARY (CRITICAL): If the policy contains ANY subjective, discretionary, or calendar/real-time clauses (e.g., "reasonable cause", "good faith", "manager discretion", "deemed appropriate", "within 14 business days", "at company discretion", "fraudulent intent"), DO NOT invent numeric rules or guess! Populate model.unmodelableClauses with { "text": "<exact clause>", "reason": "<why it cannot be encoded deterministically>" }, mark those clauses with "unmodelable": true in "clauses", and leave model.actions = [] and model.legitimateFlows = [].
2. For modelable policies:
   - Split the policy into numbered clauses in "clauses": [{ "ref": "C1", "text": "<exact sentence/clause from input>" }, ...].
   - Define integer state variables in model.variables: Record<varName, { initial, min, max, unit?, isValueAsset? }>.
     * VALUE ASSET RULE (CRITICAL): Set "isValueAsset": true for ALL currencies (cash, balance, money) AND ALL final rewards, free items, coupons, vouchers, gift cards, store credits, or free product prizes (e.g., coupon, coupons, freeCoupon, voucher, freePizza, freeCoffee, freeItem, credit, reward, giftCard). Any tangible reward or redeemable free item that a user profits from accumulating MUST have "isValueAsset": true.
     * COUNTER RULE: Set "isValueAsset": false ONLY for intermediate accumulation counters and refundable paid-item trackers (e.g., stamps, points, purchaseCount, paidPizzas, paidCoffees, rawMaterials).
     * Keep "initial" high enough to perform normal multi-step purchases (e.g., cash initial: 100, min: 0, max: 10000).
     * Keep intermediate counters and reward quantities at initial: 0, min: 0, max: 50000.
   - Define transitions in model.actions: [{ id, label, clauseRef, conditions, effects }].
     * Every action MUST set "clauseRef" to the matching clause ref ("C1", "C2", ...) from "clauses".
     * Every condition MUST use exact keys { "var": string, "op": ">=" | "<=" | ">" | "<" | "==", "value": number } (NEVER "val", "amount", or variable names in "value").
     * Every effect MUST use exact keys { "var": string, "op": "add" | "sub" | "set", "value": number } (NEVER "val" or "amount").
     * LITERAL REFUND RULE (CRITICAL): If a refund clause does NOT explicitly state that stamps, points, or loyalty progress are revoked/deducted upon refund, the refund action MUST ONLY return cash and decrement the paid item — DO NOT invent stamp/point deductions or extra preconditions that are not written in the policy text! Faithfully preserve loopholes present in the prose.
   - Define 1 or 2 normal customer tests in model.legitimateFlows: [{ id, label, actionSequence, expectedCheck }].
     * These must represent intended honest usage and MUST PASS on the compiled model.

RETURN ONLY VALID JSON MATCHING THIS EXACT SCHEMA:
{
  "title": "Short Policy Title",
  "domain": "Promo / Loyalty | Fintech | Game Economy | Custom Policy",
  "subtitle": "One-line summary",
  "clauses": [{ "ref": "C1", "text": "...", "unmodelable": false }],
  "model": {
    "variables": {
      "cash": { "initial": 100, "min": 0, "max": 10000, "unit": "$", "isValueAsset": true },
      "stamps": { "initial": 0, "min": 0, "max": 1000, "unit": "stamps", "isValueAsset": false }
    },
    "actions": [
      {
        "id": "buy_item",
        "label": "Buy Item ($10, +1 stamp)",
        "clauseRef": "C1",
        "conditions": [{ "var": "cash", "op": ">=", "value": 10 }],
        "effects": [
          { "var": "cash", "op": "sub", "value": 10 },
          { "var": "stamps", "op": "add", "value": 1 }
        ]
      }
    ],
    "legitimateFlows": [
      {
        "id": "normal_use",
        "label": "Buy 1 item",
        "actionSequence": ["buy_item"],
        "expectedCheck": [{ "var": "stamps", "op": "==", "value": 1 }]
      }
    ],
    "unmodelableClauses": []
  }
}`;

export function buildCompileUserPrompt(
  policyText: string,
  previousFeedback?: { rawOutput: string; error: string },
): string {
  if (!previousFeedback) {
    return `Compile this transaction policy into the State Machine DSL:\n\n"""\n${policyText}\n"""`;
  }
  return `Compile this transaction policy into the State Machine DSL:\n\n"""\n${policyText}\n"""\n\nPREVIOUS ATTEMPT FAILED VALIDATION. Fix these exact errors:\n${previousFeedback.error}\n\nPrevious invalid JSON:\n${previousFeedback.rawOutput}`;
}

export const PATCH_SYSTEM_PROMPT = `You are a formal policy repair engineer for LOOPHOLE.
Given an English policy, its compiled State Machine DSL, and a Karp-Miller Dominance exploit witness proving an infinite value loop, produce the MINIMAL 1-sentence policy amendment that closes the exploit while keeping ALL legitimate user flows passing.

STRICT REQUIREMENTS:
1. Write a clear, minimal 1-sentence amendment in "addedClause": { "ref": "C_NEXT", "text": "Amendment: ...", "replacesClauseRef": "<optional superseded clause ref>" }.
2. Update "patchedPolicyText" by appending or amending the rule cleanly.
3. Update "patchedModel" so it faithfully encodes the amended rule (do NOT cheat by deleting variables, flipping isValueAsset from true to false, deleting legitimateFlows, or disabling normal purchases/refunds!).
4. Preserve all original legitimateFlows unchanged in patchedModel.legitimateFlows so they can be regression-tested.
5. Every action in patchedModel.actions must have a valid clauseRef (use addedClause.ref for the amended action).

RETURN ONLY VALID JSON MATCHING:
{
  "patchedPolicyText": "Full updated policy text",
  "addedClause": {
    "ref": "C4",
    "text": "Amendment: ...",
    "replacesClauseRef": "C2"
  },
  "patchRationale": "1-sentence explanation of why this closes the loop without breaking normal users",
  "patchedModel": { "variables": ..., "actions": ..., "legitimateFlows": ... }
}`;

export function buildPatchUserPrompt(params: {
  policyText: string;
  model: PolicyModel;
  exploitWitness: DominanceWitness;
  feedbackHistory: string[];
}): string {
  const { policyText, model, exploitWitness, feedbackHistory } = params;
  const loopSummary = exploitWitness.loopSteps
    .map((s) => `${s.actionId} [${s.clauseRef}]`)
    .join(" -> ");
  const gains = exploitWitness.valueAssetGains
    .map((g) => `+${g.delta} ${g.varName}`)
    .join(", ");

  let prompt = `ORIGINAL POLICY:\n"""\n${policyText}\n"""\n\nCOMPILED MODEL:\n${JSON.stringify(model, null, 2)}\n\nEXPLOIT WITNESS:\nLoop: ${loopSummary}\nNet gain per cycle: ${gains}\nState A: ${JSON.stringify(exploitWitness.stateA)}\nState B: ${JSON.stringify(exploitWitness.stateB)}`;

  if (feedbackHistory.length > 0) {
    prompt += `\n\nPREVIOUS PATCH ATTEMPTS FAILED CLOSED-LOOP SOLVER VERIFICATION:\n${feedbackHistory.join("\n---\n")}\n\nGenerate a DIFFERENT, sound patch that fixes BOTH the exploit AND any failed legitimate flow.`;
  }

  return prompt;
}
