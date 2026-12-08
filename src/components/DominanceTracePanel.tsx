"use client";

import type { DominanceWitness, TraceStep, VariableDef } from "@/engine/types";
import { formatDelta, formatStateInline, formatVarValue } from "./formatters";

interface DominanceTracePanelProps {
  witness: DominanceWitness;
  variables: Record<string, VariableDef>;
  highlightedClauseRef: string | null;
  onHoverClause: (ref: string | null) => void;
}

function StepRow({
  step,
  variables,
  isHighlighted,
  onHoverClause,
}: {
  step: TraceStep;
  variables: Record<string, VariableDef>;
  isHighlighted: boolean;
  onHoverClause: (ref: string | null) => void;
}) {
  const deltaEntries = Object.entries(step.deltas);

  return (
    <div
      onMouseEnter={() => onHoverClause(step.clauseRef)}
      onMouseLeave={() => onHoverClause(null)}
      className={`border-b border-[#E7E4DA] px-4 py-2.5 transition-colors last:border-b-0 ${
        isHighlighted ? "bg-[#FEF3F2]" : "bg-white hover:bg-[#FAF9F5]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-5 w-6 items-center justify-center border border-[#D6D3C8] bg-[#F1EFE7] font-mono text-[11px] font-bold text-[#141413] tabular-nums">
            {String(step.index).padStart(2, "0")}
          </span>
          <span className="text-sm font-semibold text-[#141413]">
            {step.actionLabel}
          </span>
          <span className="border border-[#D92D20]/40 bg-[#FEF3F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D92D20]">
            {step.clauseRef}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {deltaEntries.map(([v, delta]) => (
            <span
              key={v}
              className={`border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                delta > 0
                  ? "border-[#0E9F6E]/35 bg-[#ECFDF5] text-[#065F46]"
                  : "border-[#D6D3C8] bg-[#F6F5F0] text-[#57534E]"
              }`}
            >
              {formatDelta(v, delta, variables)}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-1.5 pl-8 font-mono text-[11px] text-[#57534E] tabular-nums">
        State → {formatStateInline(step.stateAfter, variables)}
      </div>
    </div>
  );
}

export function DominanceTracePanel({
  witness,
  variables,
  highlightedClauseRef,
  onHoverClause,
}: DominanceTracePanelProps) {
  const varNames = Object.keys(variables);

  return (
    <section className="border border-[#D6D3C8] bg-[#FDFCFA]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D3C8] bg-[#F1EFE7] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
            DOMINANCE WITNESS TRACE
          </span>
          <span className="border border-[#D92D20]/40 bg-[#FEF3F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D92D20]">
            REPLAY VERIFIED (B → B&apos;)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {witness.valueAssetGains.map((gain) => (
            <span
              key={gain.varName}
              className="bg-[#D92D20] px-2 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums"
            >
              NET {formatDelta(gain.varName, gain.delta, variables)} / CYCLE
            </span>
          ))}
        </div>
      </div>

      {witness.setupSteps.length > 0 ? (
        <div className="border-b border-[#D6D3C8]">
          <div className="bg-[#F6F5F0] px-4 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
            PHASE 1 · SETUP PREFIX (S₀ → A) · {witness.setupSteps.length} STEP(S)
          </div>
          {witness.setupSteps.map((step) => (
            <StepRow
              key={step.index}
              step={step}
              variables={variables}
              isHighlighted={highlightedClauseRef === step.clauseRef}
              onHoverClause={onHoverClause}
            />
          ))}
        </div>
      ) : (
        <div className="border-b border-[#E7E4DA] bg-[#F6F5F0] px-4 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
          PHASE 1 · SETUP PREFIX: NONE — CYCLE BEGINS DIRECTLY FROM INITIAL STATE A = S₀
        </div>
      )}

      <div>
        <div className="flex items-center justify-between bg-[#FEF3F2] px-4 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#912018]">
          <span>
            PHASE 2 · REPEATABLE EXPLOIT CYCLE (A → B) · {witness.loopSteps.length} STEPS
          </span>
          <span>HOVER STEP TO HIGHLIGHT CLAUSE</span>
        </div>
        {witness.loopSteps.map((step) => (
          <StepRow
            key={step.index}
            step={step}
            variables={variables}
            isHighlighted={highlightedClauseRef === step.clauseRef}
            onHoverClause={onHoverClause}
          />
        ))}
      </div>

      <div className="border-t border-[#D6D3C8] bg-[#FAF9F5] p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#141413]">
            KARP-MILLER DOMINANCE PROOF: ∀v B[v] ≥ A[v] ∧ ∃v∈Assets B[v] &gt; A[v]
          </span>
          <span className="font-mono text-[10px] uppercase text-[#0E9F6E]">
            ✓ REPLAY CYCLE B → B&apos; SUCCEEDED
          </span>
        </div>
        <div className="overflow-x-auto border border-[#D6D3C8] bg-white">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead className="border-b border-[#D6D3C8] bg-[#F1EFE7] text-[10px] uppercase text-[#57534E]">
              <tr>
                <th className="px-3 py-1.5">Variable</th>
                <th className="px-3 py-1.5">State A</th>
                <th className="px-3 py-1.5">State B</th>
                <th className="px-3 py-1.5">Δ (B − A)</th>
                <th className="px-3 py-1.5">Replay B&apos;</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E4DA]">
              {varNames.map((name) => {
                const delta = witness.stateB[name] - witness.stateA[name];
                const isAssetGain =
                  Boolean(variables[name].isValueAsset) && delta > 0;
                return (
                  <tr key={name} className={isAssetGain ? "bg-[#FEF3F2]/70" : ""}>
                    <td className="px-3 py-1.5 font-semibold text-[#141413]">
                      {name}
                      {variables[name].isValueAsset && (
                        <span className="ml-1.5 border border-[#D6D3C8] bg-[#F6F5F0] px-1 text-[9px] uppercase text-[#57534E]">
                          ASSET
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-[#57534E]">
                      {formatVarValue(name, witness.stateA[name], variables)}
                    </td>
                    <td className="px-3 py-1.5 font-semibold text-[#141413]">
                      {formatVarValue(name, witness.stateB[name], variables)}
                    </td>
                    <td
                      className={`px-3 py-1.5 font-bold ${
                        isAssetGain ? "text-[#D92D20]" : "text-[#57534E]"
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </td>
                    <td className="px-3 py-1.5 font-semibold text-[#912018]">
                      {formatVarValue(
                        name,
                        witness.stateAfterReplay[name],
                        variables,
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
