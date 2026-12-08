"use client";

export interface PatchAttemptLog {
  attempt: number;
  status:
    | "SOLVER_CLEAN"
    | "EXPLOIT_REMAINING"
    | "FLOW_REGRESSION"
    | "SCHEMA_ERROR";
  addedClauseText?: string;
  detail: string;
  statesExplored?: number;
  maxDepthReached?: number;
}

interface PatchAttemptLogPanelProps {
  attemptLogs: PatchAttemptLog[];
}

export function PatchAttemptLogPanel({
  attemptLogs,
}: PatchAttemptLogPanelProps) {
  if (attemptLogs.length === 0) return null;

  return (
    <section className="border border-[#D6D3C8] bg-[#FDFCFA]">
      <div className="flex items-center justify-between border-b border-[#D6D3C8] bg-[#F1EFE7] px-4 py-2.5">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
          CLOSED-LOOP PATCH VERIFICATION LOG
        </span>
        <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
          {attemptLogs.length} / 3 ATTEMPTS
        </span>
      </div>

      <div className="divide-y divide-[#E7E4DA]">
        {attemptLogs.map((log) => {
          const isClean = log.status === "SOLVER_CLEAN";
          const isSchema = log.status === "SCHEMA_ERROR";
          const badgeStyle = isClean
            ? "border-[#0E9F6E]/40 bg-[#ECFDF5] text-[#0E9F6E]"
            : isSchema
              ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#B45309]"
              : "border-[#D92D20]/40 bg-[#FEF3F2] text-[#D92D20]";

          return (
            <div key={log.attempt} className="bg-white px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="border border-[#D6D3C8] bg-[#F1EFE7] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#141413]">
                    ATTEMPT #{log.attempt}
                  </span>
                  <span
                    className={`border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeStyle}`}
                  >
                    {log.status}
                  </span>
                </div>
                {log.statesExplored !== undefined && (
                  <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                    {log.statesExplored} states · depth {log.maxDepthReached ?? 0}
                  </span>
                )}
              </div>
              {log.addedClauseText && (
                <p className="mt-1.5 font-serif text-xs italic text-[#44403C]">
                  Proposed: &ldquo;{log.addedClauseText}&rdquo;
                </p>
              )}
              <p className="mt-1 font-mono text-[11px] text-[#57534E]">
                {log.detail}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
