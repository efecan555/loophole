"use client";

import type { VerificationResult } from "@/engine/types";

interface VerificationSealProps {
  result: VerificationResult;
  awaitingCompile?: boolean;
}

export function VerificationSeal({
  result,
  awaitingCompile = false,
}: VerificationSealProps) {
  if (awaitingCompile) {
    return (
      <section className="border-2 border-[#D6D3C8] bg-[#FDFCFA] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="bg-[#57534E] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white">
            AWAITING COMPILATION
          </span>
          <span className="font-mono text-[11px] text-[#57534E]">
            BFS + KARP-MILLER · LIMIT D≤12 / S≤10,000
          </span>
        </div>
        <h3 className="mt-2.5 font-mono text-sm font-bold tracking-tight text-[#141413]">
          EDIT POLICY PROSE ON THE LEFT AND CLICK &ldquo;HUNT EXPLOITS&rdquo; TO COMPILE &amp; VERIFY
        </h3>
      </section>
    );
  }

  const isExploit = result.status === "EXPLOIT_FOUND";
  const isUnmodelable = result.status === "UNMODELABLE";
  const isClean = result.status === "BOUNDED_CLEAN" && result.allFlowsPassed;

  const containerStyle = isExploit
    ? "border-[#D92D20] bg-[#FEF3F2]"
    : isUnmodelable
      ? "border-[#B45309] bg-[#FFFBEB]"
      : isClean
        ? "border-[#0E9F6E] bg-[#ECFDF5]"
        : "border-[#B45309] bg-[#FFFBEB]";

  const badgeStyle = isExploit
    ? "bg-[#D92D20] text-white"
    : isUnmodelable
      ? "bg-[#B45309] text-white"
      : isClean
        ? "bg-[#0E9F6E] text-white"
        : "bg-[#B45309] text-white";

  const statusTag = isExploit
    ? "EXPLOIT DETECTED"
    : isUnmodelable
      ? "OUT OF FORMAL SCOPE"
      : isClean
        ? "BOUNDED VERIFICATION SEAL"
        : "FLOW REGRESSION";

  const titleColor = isExploit
    ? "text-[#912018]"
    : isUnmodelable
      ? "text-[#92400E]"
      : isClean
        ? "text-[#065F46]"
        : "text-[#92400E]";

  const passedFlows = result.flowResults.filter((f) => f.passed).length;

  return (
    <section className={`border-2 ${containerStyle}`}>
      <div className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest ${badgeStyle}`}
          >
            {statusTag}
          </span>
          <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
            BFS + KARP-MILLER · LIMIT D≤{result.depthLimit} / S≤
            {result.stateLimit.toLocaleString("en-US")}
          </span>
        </div>

        <h3
          className={`mt-2.5 font-mono text-sm font-bold leading-snug tracking-tight sm:text-[15px] ${titleColor}`}
        >
          {result.sealText}
        </h3>

        {isUnmodelable && (
          <div className="mt-3 space-y-2 border-t border-[#F59E0B]/40 pt-3">
            <p className="text-xs font-medium text-[#78350F]">
              LOOPHOLE models only countable, deterministic state transitions.
              The clauses below cannot be faithfully compiled into a finite
              transaction machine, so verification is refused rather than faked:
            </p>
            {result.unmodelableClauses.map((item, idx) => (
              <div
                key={idx}
                className="border border-[#F59E0B]/50 bg-white/90 px-3 py-2.5"
              >
                <p className="font-serif text-sm italic text-[#141413]">
                  &ldquo;{item.text}&rdquo;
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#B45309]">
                  REASON: {item.reason}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {!isUnmodelable && (
        <div className="grid grid-cols-2 border-t border-[#D6D3C8] bg-[#FDFCFA] sm:grid-cols-4">
          <div className="border-b border-r border-[#E7E4DA] px-3.5 py-2 sm:border-b-0">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
              States Explored
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[#141413] tabular-nums">
              {result.statesExplored.toLocaleString("en-US")}
              <span className="text-xs font-normal text-[#78716C]">
                {" "}
                / {result.stateLimit.toLocaleString("en-US")}
              </span>
            </div>
          </div>
          <div className="border-b border-[#E7E4DA] px-3.5 py-2 sm:border-b-0 sm:border-r">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
              Depth Reached
            </div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[#141413] tabular-nums">
              {result.maxDepthReached}
              <span className="text-xs font-normal text-[#78716C]">
                {" "}
                / {result.depthLimit}
              </span>
            </div>
          </div>
          <div className="border-r border-[#E7E4DA] px-3.5 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
              Solver Time
            </div>
            <div
              suppressHydrationWarning
              className="mt-0.5 font-mono text-sm font-semibold text-[#141413] tabular-nums"
            >
              {result.elapsedMs.toFixed(2)} ms
            </div>
          </div>
          <div className="px-3.5 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
              Legitimate Flows
            </div>
            <div
              className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                result.allFlowsPassed ? "text-[#0E9F6E]" : "text-[#D92D20]"
              }`}
            >
              {passedFlows} / {result.flowResults.length} PASS
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
