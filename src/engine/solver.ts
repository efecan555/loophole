import {
  applyAction,
  buildInitialState,
  buildTraceSteps,
  dominates,
  runLegitimateFlows,
  verifyReplay,
} from "./transitions";
import type {
  DominanceWitness,
  PolicyAction,
  PolicyModel,
  StateVector,
  ValueAssetGain,
  VerificationResult,
} from "./types";

export { applyAction, buildInitialState, evaluateCondition, runLegitimateFlows } from "./transitions";

export const DEFAULT_MAX_DEPTH = 12;
export const DEFAULT_MAX_STATES = 10_000;
export const HONEST_BOUNDED_SEAL =
  "0 EXPLOITS WITHIN DEPTH 12 / 10,000 STATES (BOUNDED CHECK OF COMPILED MODEL)";

interface BfsNode {
  state: StateVector;
  depth: number;
  parentIdx: number;
  viaAction: PolicyAction | null;
}

export interface SolverOptions {
  maxDepth?: number;
  maxStates?: number;
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function stateKey(state: StateVector, varNames: string[]): string {
  return varNames.map((v) => state[v]).join("|");
}

function extractActions(
  queue: BfsNode[],
  fromIdx: number,
  toIdx: number,
): PolicyAction[] {
  const rev: PolicyAction[] = [];
  let cursor = toIdx;
  while (cursor !== fromIdx && cursor > 0) {
    const node = queue[cursor];
    if (node.viaAction) rev.push(node.viaAction);
    cursor = node.parentIdx;
  }
  return rev.reverse();
}

function buildWitness(
  model: PolicyModel,
  initialState: StateVector,
  varNames: string[],
  setupActions: PolicyAction[],
  loopActions: PolicyAction[],
  replayedState: StateVector,
): DominanceWitness {
  const setup = buildTraceSteps(
    initialState,
    setupActions,
    "setup",
    1,
    model.variables,
    varNames,
  );
  const loop = buildTraceSteps(
    setup.endState,
    loopActions,
    "loop",
    setup.steps.length + 1,
    model.variables,
    varNames,
  );
  const netGain: Record<string, number> = {};
  const valueAssetGains: ValueAssetGain[] = [];
  for (const v of varNames) {
    const delta = loop.endState[v] - setup.endState[v];
    if (delta !== 0) netGain[v] = delta;
    if (model.variables[v].isValueAsset && delta > 0) {
      valueAssetGains.push({ varName: v, delta, unit: model.variables[v].unit });
    }
  }
  return {
    setupSteps: setup.steps,
    loopSteps: loop.steps,
    stateA: setup.endState,
    stateB: loop.endState,
    stateAfterReplay: replayedState,
    netGain,
    valueAssetGains,
    replayVerified: true,
  };
}

export function verifyPolicy(
  model: PolicyModel,
  options: SolverOptions = {},
): VerificationResult {
  const started = nowMs();
  const depthLimit = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const stateLimit = options.maxStates ?? DEFAULT_MAX_STATES;
  const unmodelableClauses = model.unmodelableClauses ?? [];

  if (unmodelableClauses.length > 0) {
    return {
      status: "UNMODELABLE",
      statesExplored: 0,
      maxDepthReached: 0,
      depthLimit,
      stateLimit,
      elapsedMs: Number((nowMs() - started).toFixed(2)),
      truncated: false,
      witness: null,
      flowResults: [],
      allFlowsPassed: false,
      unmodelableClauses,
      sealText: "CANNOT MODEL: SUBJECTIVE / TEMPORAL CLAUSES DETECTED",
    };
  }

  const varNames = Object.keys(model.variables);
  const initialState = buildInitialState(model.variables);
  const queue: BfsNode[] = [
    { state: initialState, depth: 0, parentIdx: -1, viaAction: null },
  ];
  const visited = new Set<string>([stateKey(initialState, varNames)]);

  let head = 0;
  let maxDepthReached = 0;
  let truncated = false;
  let witness: DominanceWitness | null = null;

  bfs: while (head < queue.length) {
    const currIdx = head++;
    const curr = queue[currIdx];
    if (curr.depth >= depthLimit) continue;

    for (const action of model.actions) {
      const nextState = applyAction(curr.state, action, model.variables);
      if (!nextState) continue;

      let ancIdx = currIdx;
      while (ancIdx >= 0) {
        const anc = queue[ancIdx];
        if (dominates(nextState, anc.state, model.variables, varNames)) {
          const loopActions = [...extractActions(queue, ancIdx, currIdx), action];
          const replayed = verifyReplay(
            nextState,
            loopActions,
            model.variables,
            varNames,
          );
          if (replayed) {
            const setupActions = extractActions(queue, 0, ancIdx);
            witness = buildWitness(
              model,
              initialState,
              varNames,
              setupActions,
              loopActions,
              replayed,
            );
            maxDepthReached = Math.max(maxDepthReached, curr.depth + 1);
            break bfs;
          }
        }
        ancIdx = anc.parentIdx;
      }

      const key = stateKey(nextState, varNames);
      if (!visited.has(key)) {
        if (queue.length >= stateLimit) {
          truncated = true;
          break bfs;
        }
        visited.add(key);
        const nextDepth = curr.depth + 1;
        if (nextDepth > maxDepthReached) maxDepthReached = nextDepth;
        queue.push({
          state: nextState,
          depth: nextDepth,
          parentIdx: currIdx,
          viaAction: action,
        });
      }
    }
  }

  const flowResults = runLegitimateFlows(model);
  const allFlowsPassed = flowResults.every((f) => f.passed);

  if (witness) {
    return {
      status: "EXPLOIT_FOUND",
      statesExplored: queue.length,
      maxDepthReached,
      depthLimit,
      stateLimit,
      elapsedMs: Number((nowMs() - started).toFixed(2)),
      truncated,
      witness,
      flowResults,
      allFlowsPassed,
      unmodelableClauses: [],
      sealText: "INFINITE VALUE LOOP (DOMINANCE WITNESS)",
    };
  }

  return {
    status: "BOUNDED_CLEAN",
    statesExplored: queue.length,
    maxDepthReached,
    depthLimit,
    stateLimit,
    elapsedMs: Number((nowMs() - started).toFixed(2)),
    truncated,
    witness: null,
    flowResults,
    allFlowsPassed,
    unmodelableClauses: [],
    sealText: allFlowsPassed
      ? HONEST_BOUNDED_SEAL
      : "0 EXPLOITS FOUND, BUT LEGITIMATE USER FLOW REGRESSION DETECTED",
  };
}
