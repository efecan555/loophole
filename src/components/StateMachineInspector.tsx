"use client";

import { useState } from "react";
import type { PolicyModel } from "@/engine/types";
import { formatCondition, formatEffect } from "./formatters";

interface StateMachineInspectorProps {
  model: PolicyModel;
  highlightedClauseRef: string | null;
  onHoverClause: (ref: string | null) => void;
}

export function StateMachineInspector({
  model,
  highlightedClauseRef,
  onHoverClause,
}: StateMachineInspectorProps) {
  const [expanded, setExpanded] = useState(true);
  const varEntries = Object.entries(model.variables);

  return (
    <section className="border border-[#D6D3C8] bg-[#FDFCFA]">
      <div className="flex items-center justify-between border-b border-[#D6D3C8] bg-[#F1EFE7] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
            COMPILED STATE MACHINE DSL
          </span>
          <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
            {varEntries.length} VARS · {model.actions.length} TRANSITIONS
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="border border-[#D6D3C8] bg-[#FDFCFA] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#141413] hover:border-[#141413] cursor-pointer"
        >
          {expanded ? "COLLAPSE" : "EXPAND"}
        </button>
      </div>

      {expanded && (
        <div className="divide-y divide-[#D6D3C8]">
          <div className="p-4">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
              STATE VARIABLES
            </div>
            <div className="overflow-x-auto border border-[#E7E4DA] bg-white">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead className="border-b border-[#E7E4DA] bg-[#FAF9F5] text-[10px] uppercase text-[#57534E]">
                  <tr>
                    <th className="px-3 py-1.5">Variable</th>
                    <th className="px-3 py-1.5">Initial</th>
                    <th className="px-3 py-1.5">Domain</th>
                    <th className="px-3 py-1.5">Unit</th>
                    <th className="px-3 py-1.5">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E4DA]">
                  {varEntries.map(([name, def]) => (
                    <tr key={name}>
                      <td className="px-3 py-1.5 font-semibold text-[#141413]">
                        {name}
                      </td>
                      <td className="px-3 py-1.5 text-[#141413]">{def.initial}</td>
                      <td className="px-3 py-1.5 text-[#57534E]">
                        [{def.min}, {def.max}]
                      </td>
                      <td className="px-3 py-1.5 text-[#57534E]">
                        {def.unit ?? "—"}
                      </td>
                      <td className="px-3 py-1.5">
                        {def.isValueAsset ? (
                          <span className="border border-[#141413] bg-[#141413] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                            VALUE ASSET
                          </span>
                        ) : (
                          <span className="text-[10px] uppercase text-[#78716C]">
                            COUNTER
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
              TRANSITION ACTIONS
            </div>
            {model.actions.length === 0 ? (
              <p className="border border-[#E7E4DA] bg-white px-3 py-2 font-mono text-xs text-[#78716C]">
                No executable deterministic transitions compiled.
              </p>
            ) : (
              <div className="space-y-2">
                {model.actions.map((action) => {
                  const isHighlighted = highlightedClauseRef === action.clauseRef;
                  return (
                    <div
                      key={action.id}
                      onMouseEnter={() => onHoverClause(action.clauseRef)}
                      onMouseLeave={() => onHoverClause(null)}
                      className={`border px-3 py-2.5 font-mono text-xs transition-colors ${
                        isHighlighted
                          ? "border-[#141413] bg-[#FAF9F5]"
                          : "border-[#E7E4DA] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#141413]">
                          {action.id}
                          <span className="ml-2 font-sans text-xs font-normal text-[#57534E]">
                            — {action.label}
                          </span>
                        </span>
                        <span className="border border-[#D6D3C8] bg-[#F6F5F0] px-1.5 py-0.5 text-[10px] font-bold text-[#141413]">
                          {action.clauseRef}
                        </span>
                      </div>
                      <div className="mt-1.5 grid gap-1 text-[11px] sm:grid-cols-2">
                        <div>
                          <span className="text-[#78716C]">GUARD: </span>
                          <span className="text-[#141413]">
                            {action.conditions.map(formatCondition).join(" ∧ ")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#78716C]">EFFECT: </span>
                          <span className="text-[#141413]">
                            {action.effects.map(formatEffect).join(", ")}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
