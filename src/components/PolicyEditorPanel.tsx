"use client";

import type { DemoScenario, VerificationResult } from "@/engine/types";

interface PolicyEditorPanelProps {
  scenario: DemoScenario;
  isPatched: boolean;
  isEditingRaw: boolean;
  isCustomMode: boolean;
  isProseModified: boolean;
  isCompiling: boolean;
  isPatching: boolean;
  apiError: string | null;
  rawPolicyText: string;
  highlightedClauseRef: string | null;
  exploitClauseRefs: Set<string>;
  result: VerificationResult;
  onToggleRawEdit: () => void;
  onRawPolicyChange: (text: string) => void;
  onHoverClause: (ref: string | null) => void;
  onRunCheck: () => void;
  onHuntExploits: () => void;
  onApplyPatch: () => void;
  onRevertPatch: () => void;
}

export function PolicyEditorPanel({
  scenario,
  isPatched,
  isEditingRaw,
  isCustomMode,
  isProseModified,
  isCompiling,
  isPatching,
  apiError,
  rawPolicyText,
  highlightedClauseRef,
  exploitClauseRefs,
  result,
  onToggleRawEdit,
  onRawPolicyChange,
  onHoverClause,
  onRunCheck,
  onHuntExploits,
  onApplyPatch,
  onRevertPatch,
}: PolicyEditorPanelProps) {
  const isBusy = isCompiling || isPatching;
  const shouldCompileViaApi = isCustomMode || isProseModified;
  const canPatch =
    !isPatched &&
    result.status === "EXPLOIT_FOUND" &&
    (isCustomMode ? Boolean(result.witness) : Boolean(scenario.patch));

  return (
    <section className="flex flex-col border border-[#D6D3C8] bg-[#FDFCFA]">
      <div className="flex items-center justify-between border-b border-[#D6D3C8] bg-[#F1EFE7] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
            SPECIFICATION DOCUMENT
          </span>
          <span className="border border-[#D6D3C8] bg-[#FDFCFA] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#141413]">
            {scenario.domain}
          </span>
        </div>
        <button
          type="button"
          disabled={isBusy}
          onClick={onToggleRawEdit}
          className="border border-[#D6D3C8] bg-[#FDFCFA] px-2.5 py-1 font-mono text-[11px] font-medium text-[#141413] transition-colors hover:border-[#141413] disabled:opacity-50 cursor-pointer"
        >
          {isEditingRaw ? "CLAUSE VIEW" : "EDIT PROSE"}
        </button>
      </div>

      <div className="border-b border-[#E7E4DA] px-4 py-3">
        <h2 className="font-serif text-lg font-semibold tracking-tight text-[#141413]">
          {scenario.code}. {scenario.title}
        </h2>
        <p className="mt-0.5 text-xs text-[#57534E]">{scenario.subtitle}</p>
      </div>

      <div className="flex-1 p-4">
        {apiError && (
          <div className="mb-3 border border-[#D92D20] bg-[#FEF3F2] px-3 py-2 font-mono text-xs text-[#912018]">
            ERROR: {apiError}
          </div>
        )}

        {isEditingRaw ? (
          <div className="space-y-2">
            <textarea
              value={rawPolicyText}
              onChange={(e) => onRawPolicyChange(e.target.value)}
              rows={9}
              maxLength={5000}
              placeholder="Write or paste a countable English transaction policy (e.g. loyalty points, promo vouchers, refunds, game crafting)..."
              aria-label="Policy text editor"
              className="w-full border border-[#D6D3C8] bg-white p-3 font-serif text-[15px] leading-relaxed text-[#141413] focus:border-[#141413] focus:outline-none"
            />
            <div className="flex items-center justify-between font-mono text-[11px] text-[#57534E]">
              <span>
                {shouldCompileViaApi
                  ? "Live mode: Hunt Exploits compiles prose via /api/compile-policy (Gemini 3.5 Flash Lite, temp 0)."
                  : "Preset unchanged. Edit text to trigger live /api/compile-policy compilation."}
              </span>
              <span className="tabular-nums">{rawPolicyText.length} / 5000</span>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {scenario.clauses.map((clause) => {
              const isHighlighted = highlightedClauseRef === clause.ref;
              const isExploitSource =
                !isPatched && exploitClauseRefs.has(clause.ref);
              const isSuperseded =
                isPatched && scenario.patch?.replacesClauseRef === clause.ref;

              let rowClass = "border-[#E7E4DA] bg-white";
              if (clause.unmodelable) {
                rowClass = "border-[#F59E0B] bg-[#FFFBEB]";
              } else if (isSuperseded) {
                rowClass = "border-[#FECDCA] bg-[#FEF3F2]/60 opacity-75";
              } else if (isHighlighted) {
                rowClass = "border-[#D92D20] bg-[#FEF3F2] ring-1 ring-[#D92D20]";
              } else if (isExploitSource) {
                rowClass =
                  "border-l-[3px] border-l-[#D92D20] border-[#E7E4DA] bg-[#FEF3F2]/40";
              }

              return (
                <div
                  key={clause.ref}
                  onMouseEnter={() => onHoverClause(clause.ref)}
                  onMouseLeave={() => onHoverClause(null)}
                  className={`border px-3.5 py-3 transition-colors ${rowClass}`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold tracking-wider text-[#141413]">
                      [{clause.ref}]
                    </span>
                    <div className="flex items-center gap-1.5">
                      {clause.unmodelable && (
                        <span className="border border-[#B45309]/40 bg-[#FEF3C7] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#B45309]">
                          CANNOT MODEL
                        </span>
                      )}
                      {isSuperseded && (
                        <span className="border border-[#D92D20]/30 bg-[#FEE4E2] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#D92D20]">
                          SUPERSEDED
                        </span>
                      )}
                      {isExploitSource && !clause.unmodelable && (
                        <span className="border border-[#D92D20]/30 bg-[#FEE4E2] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#D92D20]">
                          IN WITNESS LOOP
                        </span>
                      )}
                    </div>
                  </div>
                  <p
                    className={`font-serif text-[15px] leading-relaxed text-[#141413] ${
                      isSuperseded ? "line-through decoration-[#D92D20]" : ""
                    }`}
                  >
                    {clause.text}
                  </p>
                </div>
              );
            })}

            {isPatched && scenario.patch && (
              <div
                onMouseEnter={() => onHoverClause(scenario.patch!.clauseRef)}
                onMouseLeave={() => onHoverClause(null)}
                className={`border-l-[4px] border-[#0E9F6E] bg-[#ECFDF5] px-3.5 py-3 transition-colors ${
                  highlightedClauseRef === scenario.patch.clauseRef
                    ? "ring-1 ring-[#0E9F6E]"
                    : ""
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-[#065F46]">
                    + [{scenario.patch.clauseRef}] POLICY PATCH DIFF
                  </span>
                  <span className="border border-[#0E9F6E]/40 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#0E9F6E]">
                    APPLIED &amp; RE-VERIFIED
                  </span>
                </div>
                <p className="font-serif text-[15px] font-medium leading-relaxed text-[#064E3B]">
                  {scenario.patch.text}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-[#047857]">
                  Effect: {scenario.patch.summary}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D6D3C8] bg-[#F1EFE7] px-4 py-3">
        {shouldCompileViaApi ? (
          <button
            type="button"
            disabled={isBusy || rawPolicyText.trim().length === 0}
            onClick={onHuntExploits}
            className="border border-[#141413] bg-[#141413] px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#FDFCFA] transition-colors hover:bg-[#D92D20] hover:border-[#D92D20] disabled:opacity-50 cursor-pointer"
          >
            {isCompiling ? "Compiling & Hunting..." : "Hunt Exploits"}
          </button>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={onRunCheck}
            className="border border-[#141413] bg-[#141413] px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#FDFCFA] transition-colors hover:bg-[#292524] disabled:opacity-50 cursor-pointer"
          >
            Run Bounded Check
          </button>
        )}

        <div className="flex items-center gap-2">
          {canPatch && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onApplyPatch}
              className="border border-[#0E9F6E] bg-[#0E9F6E] px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#057A55] disabled:opacity-50 cursor-pointer"
            >
              {isPatching ? "Patching & Re-Verifying..." : "Patch Policy & Re-Verify"}
            </button>
          )}
          {isPatched && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onRevertPatch}
              className="border border-[#D6D3C8] bg-white px-3 py-2 font-mono text-xs font-medium uppercase tracking-wider text-[#141413] transition-colors hover:border-[#141413] disabled:opacity-50 cursor-pointer"
            >
              Revert Patch
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
