"use client";

import type { FlowTestResult, VariableDef } from "@/engine/types";
import { formatCondition, formatVarValue } from "./formatters";

interface LegitimateFlowsPanelProps {
  flowResults: FlowTestResult[];
  variables: Record<string, VariableDef>;
}

export function LegitimateFlowsPanel({
  flowResults,
  variables,
}: LegitimateFlowsPanelProps) {
  if (flowResults.length === 0) return null;

  const passedCount = flowResults.filter((f) => f.passed).length;

  return (
    <section className="border border-[#D6D3C8] bg-[#FDFCFA]">
      <div className="flex items-center justify-between border-b border-[#D6D3C8] bg-[#F1EFE7] px-4 py-2.5">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
          LEGITIMATE USER FLOWS (REGRESSION SUITE)
        </span>
        <span
          className={`font-mono text-[11px] font-bold tabular-nums ${
            passedCount === flowResults.length
              ? "text-[#0E9F6E]"
              : "text-[#D92D20]"
          }`}
        >
          {passedCount} / {flowResults.length} PASSED
        </span>
      </div>

      <div className="divide-y divide-[#E7E4DA]">
        {flowResults.map((flow) => (
          <div key={flow.id} className="bg-white px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#141413]">{flow.label}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-[11px] text-[#57534E]">
                  {flow.actionSequence.map((act, idx) => (
                    <span key={`${flow.id}-${idx}`} className="inline-flex items-center gap-1">
                      <span className="border border-[#E7E4DA] bg-[#F6F5F0] px-1.5 py-0.5 text-[#141413]">
                        {act}
                      </span>
                      {idx < flow.actionSequence.length - 1 && (
                        <span className="text-[#A8A29E]">→</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              <span
                className={`shrink-0 border px-2 py-0.5 font-mono text-[11px] font-bold uppercase ${
                  flow.passed
                    ? "border-[#0E9F6E]/40 bg-[#ECFDF5] text-[#0E9F6E]"
                    : "border-[#D92D20]/40 bg-[#FEF3F2] text-[#D92D20]"
                }`}
              >
                {flow.passed ? "PASS" : "FAIL"}
              </span>
            </div>

            {flow.failureReason ? (
              <p className="mt-2 font-mono text-xs text-[#D92D20]">
                Failed at step {flow.failedAtStep}: {flow.failureReason}
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {flow.checks.map((chk, idx) => (
                  <span
                    key={idx}
                    className={`border px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                      chk.passed
                        ? "border-[#D6D3C8] bg-[#FAF9F5] text-[#44403C]"
                        : "border-[#D92D20] bg-[#FEF3F2] text-[#D92D20]"
                    }`}
                  >
                    {chk.passed ? "✓" : "✕"} {formatCondition(chk.condition)}{" "}
                    <span className="text-[#78716C]">
                      (got {formatVarValue(chk.condition.var, chk.actual, variables)})
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
