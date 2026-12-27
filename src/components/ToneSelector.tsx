import { TONE_OPTIONS, type ToneOption } from "../types";

interface ToneSelectorProps {
  tone: ToneOption;
  isDark?: boolean;
  onChange: (tone: ToneOption) => void;
}

export function ToneSelector({ tone, onChange }: ToneSelectorProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#6b7d71]">
          Tone
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {TONE_OPTIONS.map((option) => {
          const active = option === tone;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? "border border-[#4e7a63] bg-[#4e7a63] text-white"
                  : "border border-[#d5e1d6] bg-[#eef3ec] text-[#315340] hover:bg-[#e6efe5]"
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
