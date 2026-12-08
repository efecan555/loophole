"use client";

import { useMemo, useState } from "react";
import { DEMO_SCENARIOS, getDemoById } from "@/engine/demos";
import { verifyPolicy } from "@/engine/solver";
import type { DemoScenario } from "@/engine/types";
import { ApiRequestError, compilePolicyApi, patchPolicyApi } from "@/lib/api-client";
import { DominanceTracePanel } from "./DominanceTracePanel";
import { LegitimateFlowsPanel } from "./LegitimateFlowsPanel";
import { type PatchAttemptLog, PatchAttemptLogPanel } from "./PatchAttemptLogPanel";
import { PolicyEditorPanel } from "./PolicyEditorPanel";
import { ScenarioNav } from "./ScenarioNav";
import { StateMachineInspector } from "./StateMachineInspector";
import { VerificationSeal } from "./VerificationSeal";
import {
  DEFAULT_CUSTOM_POLICY_PROSE,
  EMPTY_CUSTOM_SCENARIO,
  WorkbenchFooter,
  WorkbenchHeader,
  collectExploitClauseRefs,
  scenarioToRawText,
} from "./WorkbenchChrome";

export function LoopholeWorkbench() {
  const [scenarioId, setScenarioId] = useState<string>(DEMO_SCENARIOS[0].id);
  const [customScenario, setCustomScenario] = useState<DemoScenario | null>(null);
  const [isPatched, setIsPatched] = useState<boolean>(false);
  const [isEditingRaw, setIsEditingRaw] = useState<boolean>(false);
  const [rawPolicyText, setRawPolicyText] = useState<string>(() =>
    scenarioToRawText(DEMO_SCENARIOS[0], false),
  );
  const [highlightedClauseRef, setHighlightedClauseRef] = useState<string | null>(null);
  const [runNonce, setRunNonce] = useState<number>(1);
  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [isPatching, setIsPatching] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [attemptLogs, setAttemptLogs] = useState<PatchAttemptLog[]>([]);

  const presetScenario = getDemoById(scenarioId);
  const scenario = customScenario ?? presetScenario;
  const isCustomMode = customScenario !== null;
  const isProseModified =
    !isCustomMode &&
    rawPolicyText.trim() !== scenarioToRawText(presetScenario, false).trim();
  const activeModel =
    isPatched && scenario.patch ? scenario.patch.patchedModel : scenario.model;

  const result = useMemo(() => {
    void runNonce;
    return verifyPolicy(activeModel);
  }, [activeModel, runNonce]);

  const exploitClauseRefs = useMemo(
    () => collectExploitClauseRefs(result.witness),
    [result.witness],
  );

  function selectScenario(nextId: string) {
    const next = getDemoById(nextId);
    setCustomScenario(null);
    setScenarioId(next.id);
    setIsPatched(false);
    setIsEditingRaw(false);
    setRawPolicyText(scenarioToRawText(next, false));
    setHighlightedClauseRef(null);
    setApiError(null);
    setAttemptLogs([]);
    setRunNonce((n) => n + 1);
  }

  function handleStartCustom() {
    setCustomScenario(EMPTY_CUSTOM_SCENARIO);
    setIsPatched(false);
    setIsEditingRaw(true);
    setRawPolicyText(DEFAULT_CUSTOM_POLICY_PROSE);
    setHighlightedClauseRef(null);
    setApiError(null);
    setAttemptLogs([]);
  }

  function handleInstantDemo() {
    const exploitable = DEMO_SCENARIOS.filter((d) => Boolean(d.patch));
    const currentIdx = isCustomMode ? -1 : exploitable.findIndex((d) => d.id === scenarioId);
    const target =
      currentIdx === -1 || isPatched
        ? exploitable[0]
        : exploitable[(currentIdx + 1) % exploitable.length];
    selectScenario(target.id);
  }

  async function handleHuntExploits() {
    setIsCompiling(true);
    setApiError(null);
    setAttemptLogs([]);
    try {
      const compiled = await compilePolicyApi(rawPolicyText);
      setCustomScenario({
        id: "custom-policy",
        code: "LIVE",
        title: compiled.title,
        domain: compiled.domain,
        subtitle: compiled.subtitle,
        clauses: compiled.clauses,
        model: compiled.model,
      });
      setIsPatched(false);
      setIsEditingRaw(false);
      setHighlightedClauseRef(null);
      setRunNonce((n) => n + 1);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Compilation failed.");
    } finally {
      setIsCompiling(false);
    }
  }

  async function handleApplyPatch() {
    if (!isCustomMode && scenario.patch) {
      setIsPatched(true);
      setIsEditingRaw(false);
      setRawPolicyText(scenarioToRawText(scenario, true));
      setHighlightedClauseRef(scenario.patch.clauseRef);
      setRunNonce((n) => n + 1);
      return;
    }

    if (!result.witness) return;
    setIsPatching(true);
    setApiError(null);
    setAttemptLogs([]);
    try {
      const patched = await patchPolicyApi({
        policyText: rawPolicyText,
        model: scenario.model,
        exploitWitness: result.witness,
      });
      setCustomScenario({
        ...scenario,
        patch: {
          clauseRef: patched.addedClause.ref,
          text: patched.addedClause.text,
          replacesClauseRef: patched.addedClause.replacesClauseRef,
          summary: patched.patchRationale,
          patchedModel: patched.patchedModel,
        },
      });
      setAttemptLogs(patched.attemptLogs);
      setIsPatched(true);
      setIsEditingRaw(false);
      setHighlightedClauseRef(patched.addedClause.ref);
      setRunNonce((n) => n + 1);
    } catch (err) {
      if (err instanceof ApiRequestError && err.attemptLogs) {
        setAttemptLogs(err.attemptLogs);
      }
      setApiError(err instanceof Error ? err.message : "Closed-loop patching failed.");
    } finally {
      setIsPatching(false);
    }
  }

  function handleRevertPatch() {
    setIsPatched(false);
    if (!isCustomMode) setRawPolicyText(scenarioToRawText(scenario, false));
    setHighlightedClauseRef(null);
    setAttemptLogs([]);
    setApiError(null);
    setRunNonce((n) => n + 1);
  }

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#141413]">
      <WorkbenchHeader
        runNonce={runNonce}
        isCustomMode={isCustomMode}
        onInstantDemo={handleInstantDemo}
      />
      <ScenarioNav
        activeScenarioId={scenario.id}
        isCustomMode={isCustomMode}
        isPatched={isPatched}
        onSelectPreset={selectScenario}
        onStartCustom={handleStartCustom}
      />

      <main className="mx-auto max-w-[1400px] px-5 py-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <PolicyEditorPanel
              scenario={scenario}
              isPatched={isPatched}
              isEditingRaw={isEditingRaw}
              isCustomMode={isCustomMode}
              isProseModified={isProseModified}
              isCompiling={isCompiling}
              isPatching={isPatching}
              apiError={apiError}
              rawPolicyText={rawPolicyText}
              highlightedClauseRef={highlightedClauseRef}
              exploitClauseRefs={exploitClauseRefs}
              result={result}
              onToggleRawEdit={() => setIsEditingRaw((prev) => !prev)}
              onRawPolicyChange={setRawPolicyText}
              onHoverClause={setHighlightedClauseRef}
              onRunCheck={() => setRunNonce((n) => n + 1)}
              onHuntExploits={handleHuntExploits}
              onApplyPatch={handleApplyPatch}
              onRevertPatch={handleRevertPatch}
            />
          </div>

          <div className="space-y-5 lg:col-span-7">
            <VerificationSeal
              result={result}
              awaitingCompile={isCustomMode && scenario.clauses.length === 0}
            />
            <PatchAttemptLogPanel attemptLogs={attemptLogs} />
            {result.witness && (
              <DominanceTracePanel
                witness={result.witness}
                variables={activeModel.variables}
                highlightedClauseRef={highlightedClauseRef}
                onHoverClause={setHighlightedClauseRef}
              />
            )}
            <LegitimateFlowsPanel
              flowResults={result.flowResults}
              variables={activeModel.variables}
            />
            <StateMachineInspector
              model={activeModel}
              highlightedClauseRef={highlightedClauseRef}
              onHoverClause={setHighlightedClauseRef}
            />
          </div>
        </div>
      </main>

      <WorkbenchFooter />
    </div>
  );
}
