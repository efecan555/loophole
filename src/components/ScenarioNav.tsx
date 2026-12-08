"use client";

import { DEMO_SCENARIOS } from "@/engine/demos";

interface ScenarioNavProps {
  activeScenarioId: string;
  isCustomMode: boolean;
  isPatched: boolean;
  onSelectPreset: (id: string) => void;
  onStartCustom: () => void;
}

export function ScenarioNav({
  activeScenarioId,
  isCustomMode,
  isPatched,
  onSelectPreset,
  onStartCustom,
}: ScenarioNavProps) {
  return (
    <nav
      aria-label="Preset policy scenarios"
      className="border-b border-[#D6D3C8] bg-[#F1EFE7]"
    >
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-stretch gap-px bg-[#D6D3C8] px-5">
        {DEMO_SCENARIOS.map((item) => {
          const active = !isCustomMode && item.id === activeScenarioId;
          const isEdge = !item.patch;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPreset(item.id)}
              className={`flex min-w-[200px] flex-1 items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                active
                  ? "bg-[#FDFCFA] text-[#141413] shadow-[inset_0_-2px_0_0_#141413]"
                  : "bg-[#F6F5F0] text-[#57534E] hover:bg-[#FDFCFA] hover:text-[#141413]"
              }`}
            >
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
                  {item.code} · {item.domain}
                </div>
                <div className="truncate font-serif text-sm font-semibold">
                  {item.title}
                </div>
              </div>
              <span
                className={`shrink-0 border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                  isEdge
                    ? "border-[#B45309]/40 bg-[#FFFBEB] text-[#B45309]"
                    : active && isPatched
                      ? "border-[#0E9F6E]/40 bg-[#ECFDF5] text-[#0E9F6E]"
                      : "border-[#D92D20]/30 bg-[#FEF3F2] text-[#D92D20]"
                }`}
              >
                {isEdge ? "REFUSAL" : active && isPatched ? "PATCHED" : "EXPLOIT"}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onStartCustom}
          className={`flex min-w-[170px] items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
            isCustomMode
              ? "bg-[#FDFCFA] text-[#141413] shadow-[inset_0_-2px_0_0_#141413]"
              : "bg-[#F6F5F0] text-[#57534E] hover:bg-[#FDFCFA] hover:text-[#141413]"
          }`}
        >
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
              LIVE GEMINI + SOLVER
            </div>
            <div className="font-serif text-sm font-semibold">
              + Custom Policy
            </div>
          </div>
          <span className="shrink-0 border border-[#141413]/30 bg-white px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#141413]">
            API
          </span>
        </button>
      </div>
    </nav>
  );
}
