import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { TriangleAlert } from "lucide-react";
import { BrightMode, BrightModeOverlay } from "./components/BrightMode";
import { CurtainStage } from "./components/CurtainStage";
import { GiantBell } from "./components/GiantBell";
import { GlassShatter } from "./components/GlassShatter";
import { HeaderBar } from "./components/HeaderBar";
import { ModeSelector } from "./components/ModeSelector";
import { PremiumPlan } from "./components/PremiumPlan";
import { ResultCard } from "./components/ResultCard";
import { Snowfall } from "./components/Snowfall";
import type {
  CaptureEventPayload,
  ToneOption,
  TransformMode,
  TransformResponse,
} from "./types";

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function playGlassShatterSound() {
  try {
    const AudioContextCtor =
      window.AudioContext ??
      (
        window as unknown as {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;
    if (!AudioContextCtor) return;

    const ctx = new AudioContextCtor();
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const noiseLength = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) {
      const decay = Math.pow(1 - i / noiseLength, 2.4);
      channel[i] = (Math.random() * 2 - 1) * decay;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 1400;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    noise.connect(highpass);
    highpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.46);

    for (let i = 0; i < 7; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + 0.015 + Math.random() * 0.18;
      const frequency = 1600 + Math.random() * 3600;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(frequency, start);
      osc.frequency.exponentialRampToValueAtTime(
        frequency * 0.82,
        start + 0.22,
      );
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        start + 0.25 + Math.random() * 0.2,
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1300);
  } catch {
    // Audio is only a flourish; ignore browsers that block it.
  }
}

export function App() {
  const isTauri = isTauriRuntime();
  const [inputText, setInputText] = useState<string>("");
  const [activeMode, setActiveMode] = useState<TransformMode | null>(null);
  const [tone, setTone] = useState<ToneOption>("Professional");
  const [result, setResult] = useState<TransformResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [shattered, setShattered] = useState(false);
  const [shatterOrigin, setShatterOrigin] = useState({ x: 0, y: 0 });
  const [brightMode, setBrightMode] = useState(false);

  useEffect(() => {
    if (isTauri) return;
    const root = document.documentElement;
    root.classList.toggle("site-bright-mode", brightMode);
    return () => root.classList.remove("site-bright-mode");
  }, [brightMode, isTauri]);

  useEffect(() => {
    if (!isTauri) return;

    const unlistenPromise = listen<CaptureEventPayload>(
      "selection-captured",
      (event) => {
        setInputText(event.payload.text);
        setActiveMode(null);
        setResult(null);
        setError(null);
        setCopied(false);
      },
    );

    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, [isTauri]);

  const handleClose = useCallback(() => {
    if (!isTauri) return;
    invoke("hide_popup").catch(() => {});
  }, [isTauri]);

  const runTransform = useCallback(
    async (mode: TransformMode, selectedTone: ToneOption = tone) => {
      if (!inputText.trim() || loading) return;

      setActiveMode(mode);
      setError(null);
      setCopied(false);

      if (!isTauri) {
        setError("Run via desktop overlay (not browser) to capture & replace text.");
        return;
      }

      setLoading(true);
      try {
        const response = await invoke<TransformResponse>("transform_message", {
          text: inputText,
          mode,
          tone: selectedTone,
        });
        setResult(response);
      } catch (err) {
        setResult(null);
        setError(typeof err === "string" ? err : String(err));
      } finally {
        setLoading(false);
      }
    },
    [inputText, isTauri, loading, tone],
  );

  const handleCopy = useCallback(async () => {
    if (!result) return;
    if (isTauri) {
      await invoke("copy_result", { text: result.rewritten_message });
    } else {
      await navigator.clipboard.writeText(result.rewritten_message);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }, [isTauri, result]);

  const handleReplace = useCallback(async () => {
    if (!result || !isTauri) return;
    try {
      await invoke("replace_selection", { text: result.rewritten_message });
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    }
  }, [isTauri, result]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
      } else if (
        event.key === "Enter" &&
        !event.shiftKey &&
        result &&
        !loading &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        event.preventDefault();
        void handleReplace();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleClose, handleReplace, loading, result]);

  const handleDoNotPress = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      setShatterOrigin({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
      setShattered(true);
      playGlassShatterSound();
    },
    [],
  );

  return (
    <CurtainStage enabled={!isTauri}>
      <div
        className={`relative h-full w-full overflow-hidden p-1.5 ${
          !isTauri
            ? "flex items-center justify-center bg-[radial-gradient(ellipse_at_top,#d6e4e4_0%,#bfd3d6_48%,#adc6c9_100%)]"
            : ""
        }`}
      >
      {!isTauri && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.5),transparent_58%)]"
          />
          <BrightModeOverlay bright={brightMode} />
          <Snowfall />
        </>
      )}

      <div
        className={`animate-pop-in relative z-10 flex flex-col items-center gap-4 ${
          shattered ? "pointer-events-none select-none" : ""
        }`}
        aria-hidden={shattered || undefined}
        inert={shattered || undefined}
      >
        <div
          className={`flex flex-col overflow-hidden rounded-2xl border border-[#dce5d9] bg-gradient-to-br from-[#fdfcf8] to-[#f4f7f0] text-[#24382c] shadow-[0_10px_30px_rgba(34,51,42,0.20)] ${
            !isTauri
              ? "h-[min(78vh,400px)] w-[min(92vw,680px)]"
              : "h-full max-h-[340px] w-full max-w-[424px]"
          }`}
        >
          <HeaderBar
            tone={tone}
            onToneChange={(nextTone) => {
              setTone(nextTone);
              if (activeMode && inputText.trim()) {
                void runTransform(activeMode, nextTone);
              }
            }}
            onClose={handleClose}
          />

          <main className="flex flex-1 flex-col gap-2 p-3.5 pt-3">
            <textarea
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (result) {
                  setResult(null);
                  setCopied(false);
                  setError(null);
                }
              }}
              rows={2}
              placeholder="Selected text appears here. You can also type or paste a message."
              className="h-[68px] w-full resize-none rounded-[11px] border border-[#d5e0d4] bg-white px-3 py-2 text-[12.5px] leading-snug text-[#24382c] placeholder:text-[#93a297] transition-colors focus:border-[#7fa890] focus:outline-none"
            />

            <ModeSelector
              activeMode={activeMode}
              loading={loading}
              disabled={!inputText.trim()}
              onSelectAndRun={(m) => void runTransform(m)}
            />

            <ResultCard
              result={result}
              loading={loading}
              error={error}
              copied={copied}
              isTauri={isTauri}
              onCopy={() => void handleCopy()}
              onReplace={() => void handleReplace()}
            />
          </main>
        </div>

        {!isTauri && (
          <button
            type="button"
            onClick={handleDoNotPress}
            className="do-not-press group relative inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-white/45 bg-gradient-to-b from-[#ff5a4e] via-[#df2f2f] to-[#a81414] px-6 text-[12px] font-extrabold uppercase tracking-[0.18em] text-white transition-all duration-200 hover:-rotate-1 hover:scale-[1.06] active:scale-95"
          >
            <TriangleAlert className="h-4 w-4" />
            <span>Do Not Press</span>
          </button>
        )}
      </div>

      {!isTauri && (
        <PremiumPlan
          leadingButton={
            <BrightMode
              bright={brightMode}
              onToggle={() => setBrightMode((value) => !value)}
            />
          }
        />
      )}
      {!isTauri && <GiantBell />}

        {!isTauri && shattered && (
          <GlassShatter
            origin={shatterOrigin}
            onReload={() => window.location.reload()}
          />
        )}
      </div>
    </CurtainStage>
  );
}

export default App;
