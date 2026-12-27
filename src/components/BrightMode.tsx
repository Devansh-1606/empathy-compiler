import { Moon, Sun } from "lucide-react";

interface BrightModeProps {
  bright: boolean;
  onToggle: () => void;
}

export function BrightMode({ bright, onToggle }: BrightModeProps) {
  return (
    <button
      type="button"
      aria-pressed={bright}
      aria-label={bright ? "Switch off bright mode" : "Dark mode"}
      title={bright ? "Turn the sun back down" : "Dark mode (trust us)"}
      onClick={onToggle}
      className={`relative z-10 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-[11.5px] font-extrabold uppercase tracking-[0.12em] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.04] active:scale-95 ${
        bright
          ? "border-white/80 bg-gradient-to-b from-[#fffbe6] via-[#ffe88f] to-[#ffc93c] text-[#5a3b00] shadow-[0_0_0_3px_rgba(255,255,255,0.35),0_0_28px_rgba(255,236,150,0.95),0_8px_24px_rgba(88,57,10,0.3)]"
          : "border-white/45 bg-gradient-to-b from-[#2b3b44] via-[#1b2a32] to-[#101b21] text-[#e8f4f8] shadow-[0_8px_24px_rgba(8,20,28,0.4)]"
      }`}
    >
      {bright ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
      <span className="hidden min-[400px]:inline">
        {bright ? "Bright Mode" : "Dark Mode"}
      </span>
    </button>
  );
}

export function BrightModeOverlay({ bright }: { bright: boolean }) {
  if (!bright) return null;

  return (
    <div
      aria-hidden="true"
      className="bright-overlay pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <div className="bright-glow absolute inset-0" />
      <div className="bright-rays" />
      <div className="bright-sun" />
      <div className="bright-sparkles absolute inset-0" />
    </div>
  );
}
