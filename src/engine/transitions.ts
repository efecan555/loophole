import type {
  Condition,
  FlowCheckOutcome,
  FlowTestResult,
  PolicyAction,
  PolicyModel,
  StateVector,
  TraceStep,
  VariableDef,
} from "./types";

export function buildInitialState(
  variables: Record<string, VariableDef>,
): StateVector {
  const state: StateVector = {};
  for (const [name, def] of Object.entries(variables)) {
    state[name] = def.initial;
  }
  return state;
}

export function evaluateCondition(
  state: StateVector,
  condition: Condition,
): boolean {
  const val = state[condition.var];
  if (val === undefined) return false;
  switch (condition.op) {
    case ">=":
      return val >= condition.value;
    case "<=":
      return val <= condition.value;
    case ">":
      return val > condition.value;
    case "<":
      return val < condition.value;
    case "==":
      return val === condition.value;
  }
}

export function applyAction(
  state: StateVector,
  action: PolicyAction,
  variables: Record<string, VariableDef>,
): StateVector | null {
  for (const cond of action.conditions) {
    if (!evaluateCondition(state, cond)) return null;
  }

  const next: StateVector = { ...state };
  for (const effect of action.effects) {
    if (next[effect.var] === undefined) return null;
    if (effect.op === "add") next[effect.var] += effect.value;
    else if (effect.op === "sub") next[effect.var] -= effect.value;
    else if (effect.op === "set") next[effect.var] = effect.value;
  }

  for (const [name, def] of Object.entries(variables)) {
    const val = next[name];
    if (val < def.min || val > def.max) return null;
  }
  return next;
}

export function dominates(
  candidateB: StateVector,
  ancestorA: StateVector,
  variables: Record<string, VariableDef>,
  varNames: string[],
): boolean {
  let hasStrictValueGain = false;
  for (const name of varNames) {
    const bVal = candidateB[name];
    const aVal = ancestorA[name];
    if (bVal < aVal) return false;
    if (variables[name].isValueAsset && bVal > aVal) {
      hasStrictValueGain = true;
    }
  }
  return hasStrictValueGain;
}

export function verifyReplay(
  startStateB: StateVector,
  loopActions: PolicyAction[],
  variables: Record<string, VariableDef>,
  varNames: string[],
): StateVector | null {
  let curr: StateVector = { ...startStateB };
  for (const action of loopActions) {
    const next = applyAction(curr, action, variables);
    if (!next) return null;
    curr = next;
  }
  if (!dominates(curr, startStateB, variables, varNames)) return null;
  return curr;
}

export function buildTraceSteps(
  startState: StateVector,
  actions: PolicyAction[],
  phase: "setup" | "loop",
  startIndex: number,
  variables: Record<string, VariableDef>,
  varNames: string[],
): { steps: TraceStep[]; endState: StateVector } {
  const steps: TraceStep[] = [];
  let curr = { ...startState };
  for (let i = 0; i < actions.length; i++) {
    const act = actions[i];
    const next = applyAction(curr, act, variables)!;
    const deltas: Record<string, number> = {};
    for (const v of varNames) {
      const d = next[v] - curr[v];
      if (d !== 0) deltas[v] = d;
    }
    steps.push({
      index: startIndex + i,
      phase,
      actionId: act.id,
      actionLabel: act.label,
      clauseRef: act.clauseRef,
      stateBefore: { ...curr },
      stateAfter: { ...next },
      deltas,
    });
    curr = next;
  }
  return { steps, endState: curr };
}

export function runLegitimateFlows(model: PolicyModel): FlowTestResult[] {
  const actionById = new Map(model.actions.map((a) => [a.id, a]));
  const initialState = buildInitialState(model.variables);

  return model.legitimateFlows.map((flow) => {
    let curr = { ...initialState };
    for (let i = 0; i < flow.actionSequence.length; i++) {
      const actionId = flow.actionSequence[i];
      const action = actionById.get(actionId);
      if (!action) {
        return {
          id: flow.id,
          label: flow.label,
          actionSequence: flow.actionSequence,
          passed: false,
          failedAtStep: i + 1,
          failureReason: `Unknown action "${actionId}"`,
          finalState: curr,
          checks: [],
        };
      }
      const next = applyAction(curr, action, model.variables);
      if (!next) {
        return {
          id: flow.id,
          label: flow.label,
          actionSequence: flow.actionSequence,
          passed: false,
          failedAtStep: i + 1,
          failureReason: `Precondition or bound failed on "${action.label}"`,
          finalState: curr,
          checks: [],
        };
      }
      curr = next;
    }

    const checks: FlowCheckOutcome[] = flow.expectedCheck.map((condition) => ({
      condition,
      actual: curr[condition.var] ?? 0,
      passed: evaluateCondition(curr, condition),
    }));

    return {
      id: flow.id,
      label: flow.label,
      actionSequence: flow.actionSequence,
      passed: checks.every((c) => c.passed),
      finalState: curr,
      checks,
    };
  });
}
