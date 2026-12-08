export type ComparisonOp = ">=" | "<=" | ">" | "<" | "==";

export type EffectOp = "add" | "sub" | "set";

export interface VariableDef {
  initial: number;
  min: number;
  max: number;
  unit?: string;
  isValueAsset?: boolean;
}

export interface Condition {
  var: string;
  op: ComparisonOp;
  value: number;
}

export interface Effect {
  var: string;
  op: EffectOp;
  value: number;
}

export interface PolicyAction {
  id: string;
  label: string;
  clauseRef: string;
  conditions: Condition[];
  effects: Effect[];
}

export interface LegitimateFlow {
  id: string;
  label: string;
  actionSequence: string[];
  expectedCheck: Condition[];
}

export interface UnmodelableClause {
  text: string;
  reason: string;
}

export interface PolicyModel {
  variables: Record<string, VariableDef>;
  actions: PolicyAction[];
  legitimateFlows: LegitimateFlow[];
  unmodelableClauses?: UnmodelableClause[];
}

export type StateVector = Record<string, number>;

export interface TraceStep {
  index: number;
  phase: "setup" | "loop";
  actionId: string;
  actionLabel: string;
  clauseRef: string;
  stateBefore: StateVector;
  stateAfter: StateVector;
  deltas: Record<string, number>;
}

export interface ValueAssetGain {
  varName: string;
  delta: number;
  unit?: string;
}

export interface DominanceWitness {
  setupSteps: TraceStep[];
  loopSteps: TraceStep[];
  stateA: StateVector;
  stateB: StateVector;
  stateAfterReplay: StateVector;
  netGain: Record<string, number>;
  valueAssetGains: ValueAssetGain[];
  replayVerified: boolean;
}

export interface FlowCheckOutcome {
  condition: Condition;
  actual: number;
  passed: boolean;
}

export interface FlowTestResult {
  id: string;
  label: string;
  actionSequence: string[];
  passed: boolean;
  failedAtStep?: number;
  failureReason?: string;
  finalState: StateVector;
  checks: FlowCheckOutcome[];
}

export type VerificationStatus =
  | "EXPLOIT_FOUND"
  | "BOUNDED_CLEAN"
  | "UNMODELABLE";

export interface VerificationResult {
  status: VerificationStatus;
  statesExplored: number;
  maxDepthReached: number;
  depthLimit: number;
  stateLimit: number;
  elapsedMs: number;
  truncated: boolean;
  witness: DominanceWitness | null;
  flowResults: FlowTestResult[];
  allFlowsPassed: boolean;
  unmodelableClauses: UnmodelableClause[];
  sealText: string;
}

export interface PolicyClause {
  ref: string;
  text: string;
  unmodelable?: boolean;
}

export interface PolicyPatch {
  clauseRef: string;
  text: string;
  replacesClauseRef?: string;
  summary: string;
  patchedModel: PolicyModel;
}

export interface DemoScenario {
  id: string;
  code: string;
  title: string;
  domain: string;
  subtitle: string;
  clauses: PolicyClause[];
  model: PolicyModel;
  patch?: PolicyPatch;
}
