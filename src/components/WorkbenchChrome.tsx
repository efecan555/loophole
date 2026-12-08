"use client";

import type { DemoScenario } from "@/engine/types";

export const DEFAULT_CUSTOM_POLICY_PROSE =
  "Customers buy a $20 gift card and earn 200 bonus points. Gift cards can be refunded for $20 cash at any time. 400 points redeem for a $5 cash voucher.";

export const EMPTY_CUSTOM_SCENARIO: DemoScenario = {
  id: "custom-policy",
  code: "CUSTOM",
  title: "Custom Transaction Policy",
  domain: "Live Compiler",
  subtitle: "Write or paste English policy prose and click Hunt Exploits",
  clauses: [],
  model: {
    variables: {
      cash: { initial: 100, min: 0, max: 10000, unit: "$", isValueAsset: true },
    },
    actions: [],
    legitimateFlows: [],
  },
};

export function scenarioToRawText(
  scenario: DemoScenario,
  patched: boolean,
): string {
  const lines = scenario.clauses.map((c) => `[${c.ref}] ${c.text}`);
  if (patched && scenario.patch) {
    lines.push(`[${scenario.patch.clauseRef} PATCH] ${scenario.patch.text}`);
  }
  return lines.join("\n");
}

export function collectExploitClauseRefs(
  witness: { setupSteps: Array<{ clauseRef: string }>; loopSteps: Array<{ clauseRef: string }> } | null,
): Set<string> {
  const refs = new Set<string>();
  if (!witness) return refs;
  for (const step of witness.setupSteps) refs.add(step.clauseRef);
  for (const step of witness.loopSteps) refs.add(step.clauseRef);
  return refs;
}

interface WorkbenchHeaderProps {
  runNonce: number;
  isCustomMode: boolean;
  onInstantDemo: () => void;
}

export function WorkbenchHeader({
  runNonce,
  isCustomMode,
  onInstantDemo,
}: WorkbenchHeaderProps) {
  return (
    <header className="border-b border-[#141413] bg-[#FDFCFA]">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-5 py-3.5">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-mono text-xl font-bold tracking-[0.14em] text-[#141413]">
            LOOPHOLE
          </h1>
          <span className="hidden h-4 w-px bg-[#D6D3C8] sm:inline-block" />
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#57534E]">
            Bounded Formal Model Checker · Transaction Policies
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden border border-[#D6D3C8] bg-[#F6F5F0] px-2.5 py-1 font-mono text-[11px] text-[#57534E] md:inline-block">
            RUN #{String(runNonce).padStart(2, "0")} ·{" "}
            {isCustomMode ? "GEMINI + SOLVER" : "DETERMINISTIC ENGINE"}
          </span>
          <button
            type="button"
            onClick={onInstantDemo}
            className="border-2 border-[#141413] bg-[#141413] px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#FDFCFA] transition-colors hover:border-[#D92D20] hover:bg-[#D92D20] cursor-pointer"
          >
            Try Instant Demo
          </button>
        </div>
      </div>
    </header>
  );
}

export function WorkbenchFooter() {
  return (
    <footer className="mt-8 border-t border-[#D6D3C8] bg-[#F1EFE7]">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-5 py-3 font-mono text-[11px] text-[#57534E]">
        <span>
          HONEST BOUNDARY: Models countable transaction policies only. Subjective
          legal clauses are refused explicitly.
        </span>
        <span>SOLVER: BFS + KARP-MILLER DOMINANCE + REPLAY CHECK</span>
      </div>
    </footer>
  );
}
