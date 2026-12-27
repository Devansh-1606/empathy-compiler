import { Leaf, X } from "lucide-react";
import { TONE_OPTIONS, type ToneOption } from "../types";

interface HeaderBarProps {
  tone: ToneOption;
  onToneChange: (tone: ToneOption) => void;
  onClose: () => void;
}

export function HeaderBar({ tone, onToneChange, onClose }: HeaderBarProps) {
  return (
    <header
      data-tauri-drag-region
      className="flex h-11 shrink-0 items-center justify-between border-b border-[#e3eae0] px-3.5 select-none cursor-grab active:cursor-grabbing"
    >
      <div data-tauri-drag-region className="flex items-center gap-2">
        <div className="flex h-[22px] w-[22px] items-center justify-center rounded-[7px] bg-gradient-to-br from-[#7ca88d] to-[#4e7a63]">
          <Leaf className="h-3 w-3 text-white" strokeWidth={2.2} />
        </div>
        <span className="text-[12.5px] font-semibold tracking-tight text-[#24382c]">
          Empathy Compiler
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <label className="flex h-[26px] cursor-pointer items-center gap-1.5 rounded-full border border-[#d5e1d6] bg-[#eef3ec] px-2.5 text-[11.5px] transition-colors hover:border-[#bdd2c2] hover:bg-[#e6efe5]">
          <span className="text-[10.5px] text-[#7a8b7f]">Tone</span>
          <select
            aria-label="Tone"
            value={tone}
            onChange={(e) => onToneChange(e.target.value as ToneOption)}
            className="cursor-pointer appearance-none bg-transparent font-semibold text-[#2f4b3b] focus:outline-none"
          >
            {TONE_OPTIONS.map((t) => (
              <option key={t} value={t} className="bg-[#fffdf9] text-[#24382c]">
                {t}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={onClose}
          title="Close (Esc)"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[10px] text-[#7a8b7f] transition-colors hover:bg-[#e9eee4] hover:text-[#2f4b3b] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
