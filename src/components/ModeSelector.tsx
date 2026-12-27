import { Loader2 } from "lucide-react";
import type { TransformMode } from "../types";

interface ModeSelectorProps {
  activeMode: TransformMode | null;
  loading: boolean;
  disabled: boolean;
  onSelectAndRun: (mode: TransformMode) => void;
}

export function ModeSelector({
  activeMode,
  loading,
  disabled,
  onSelectAndRun,
}: ModeSelectorProps) {
  const base =
    "flex h-[38px] items-center justify-center gap-1.5 rounded-[10px] border px-2.5 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45";

  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => onSelectAndRun("corporate_to_human")}
        title="Translate jargon and corporate speak into plain, everyday language"
        className={`${base} ${
          activeMode === "corporate_to_human"
            ? "border-[#4e7a63] bg-[#4e7a63] text-white"
            : "border-[#cfddd1] bg-[#eff4ec] text-[#315340] hover:bg-[#e6efe5]"
        }`}
      >
        {loading && activeMode === "corporate_to_human" && (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        )}
        <span>Corporate &rarr; Human</span>
      </button>

      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => onSelectAndRun("raw_to_professional")}
        title="Rewrite raw or emotional messages in a calm, professional way"
        className={`${base} ${
          activeMode === "raw_to_professional"
            ? "border-[#4e7a63] bg-[#4e7a63] text-white"
            : "border-[#cfddd1] bg-[#eff4ec] text-[#315340] hover:bg-[#e6efe5]"
        }`}
      >
        {loading && activeMode === "raw_to_professional" && (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        )}
        <span>Raw &rarr; Professional</span>
      </button>
    </div>
  );
}
