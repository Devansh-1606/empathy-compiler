import { useCallback, useEffect, useRef } from "react";
import { Bell } from "lucide-react";

interface Partial {
  ratio: number;
  gain: number;
  decay: number;
}

const PARTIALS: Partial[] = [
  { ratio: 0.5, gain: 0.5, decay: 3.1 },
  { ratio: 1, gain: 0.62, decay: 2.7 },
  { ratio: 1.19, gain: 0.34, decay: 2.0 },
  { ratio: 1.56, gain: 0.3, decay: 1.6 },
  { ratio: 2.0, gain: 0.28, decay: 1.3 },
  { ratio: 2.51, gain: 0.2, decay: 1.0 },
  { ratio: 3.01, gain: 0.16, decay: 0.8 },
  { ratio: 4.17, gain: 0.12, decay: 0.55 },
  { ratio: 5.43, gain: 0.09, decay: 0.38 },
  { ratio: 6.8, gain: 0.05, decay: 0.26 },
];

const STRIKES = [0, 0.82, 1.64, 2.46, 3.28, 4.1];
const SHAKE_DURATION_MS = 5200;
const SOUND_TAIL_MS = 7600;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function scheduleGiantBell(ctx: AudioContext) {
  const start = ctx.currentTime + 0.015;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.8, start);

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-16, start);
  compressor.knee.setValueAtTime(12, start);
  compressor.ratio.setValueAtTime(6, start);
  compressor.attack.setValueAtTime(0.003, start);
  compressor.release.setValueAtTime(0.25, start);

  master.connect(compressor);
  compressor.connect(ctx.destination);

  const noiseLength = Math.floor(ctx.sampleRate * 0.12);
  const clankNoise = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
  const noiseData = clankNoise.getChannelData(0);
  for (let i = 0; i < noiseLength; i++) {
    noiseData[i] =
      (Math.random() * 2 - 1) * Math.pow(1 - i / noiseLength, 3);
  }

  STRIKES.forEach((offset, strikeIndex) => {
    const when = start + offset;
    const strikeGain = 1 - strikeIndex * 0.06;

    for (const partial of PARTIALS) {
      const frequency = 392 * partial.ratio;
      const detunes = [-3, 4];

      for (const cents of detunes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(
          frequency * (1 + cents * 0.0006),
          when,
        );

        const peak = Math.max(
          0.0001,
          partial.gain * strikeGain * (cents < 0 ? 0.55 : 0.45),
        );
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(peak, when + 0.006);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          when + partial.decay,
        );

        osc.connect(gain);
        gain.connect(master);
        osc.start(when);
        osc.stop(when + partial.decay + 0.05);
      }
    }

    // Metallic clapper clank.
    const clank = ctx.createOscillator();
    const clankGain = ctx.createGain();
    clank.type = "triangle";
    clank.frequency.setValueAtTime(1180 + strikeIndex * 14, when);
    clank.frequency.exponentialRampToValueAtTime(620, when + 0.12);
    clankGain.gain.setValueAtTime(0.0001, when);
    clankGain.gain.exponentialRampToValueAtTime(
      0.18 * strikeGain,
      when + 0.004,
    );
    clankGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    clank.connect(clankGain);
    clankGain.connect(master);
    clank.start(when);
    clank.stop(when + 0.2);

    // Short filter-noise transient on impact.
    const noise = ctx.createBufferSource();
    noise.buffer = clankNoise;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(1900, when);
    bandpass.Q.setValueAtTime(0.8, when);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.16 * strikeGain, when);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(master);
    noise.start(when);
    noise.stop(when + 0.13);
  });
}

export function GiantBell() {
  const audioRef = useRef<AudioContext | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const tailTimerRef = useRef<number | null>(null);

  const stopSound = useCallback(() => {
    const ctx = audioRef.current;
    audioRef.current = null;
    if (!ctx) return;
    try {
      void ctx.close().catch(() => {});
    } catch {
      // Ignore audio teardown failures.
    }
  }, []);

  const stopShake = useCallback(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("screen-shaking");
    }
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
  }, []);

  const startRinging = useCallback(() => {
    stopShake();
    stopSound();
    if (tailTimerRef.current !== null) {
      window.clearTimeout(tailTimerRef.current);
      tailTimerRef.current = null;
    }

    let ctx: AudioContext | null = null;
    const AudioContextCtor = getAudioContextCtor();
    if (AudioContextCtor) {
      try {
        ctx = new AudioContextCtor();
        audioRef.current = ctx;
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        scheduleGiantBell(ctx);
      } catch {
        // Sound is the joke, but the screen should still shake.
      }
    }

    const root = document.documentElement;
    // Restart the shake animation if the bell is pressed while already ringing.
    void root.offsetWidth;
    root.classList.add("screen-shaking");

    shakeTimerRef.current = window.setTimeout(() => {
      stopShake();
    }, SHAKE_DURATION_MS);

    const currentCtx = ctx;
    tailTimerRef.current = window.setTimeout(() => {
      if (currentCtx && audioRef.current === currentCtx) {
        stopSound();
      }
      tailTimerRef.current = null;
    }, SOUND_TAIL_MS);
  }, [stopShake, stopSound]);

  useEffect(
    () => () => {
      stopShake();
      stopSound();
      if (tailTimerRef.current !== null) {
        window.clearTimeout(tailTimerRef.current);
        tailTimerRef.current = null;
      }
    },
    [stopShake, stopSound],
  );

  return (
    <button
      type="button"
      aria-label="Notifications"
      onClick={startRinging}
      className="group fixed left-3 top-3 z-40 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/55 bg-gradient-to-b from-[#f9fcfa] to-[#dce8e2] text-[#2f4b3b] shadow-[0_8px_24px_rgba(26,48,38,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95 sm:left-5 sm:top-5"
    >
      <Bell className="h-[19px] w-[19px] transition-transform group-hover:-rotate-12" />
      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e23b3b] px-1 text-[9px] font-extrabold leading-none text-white shadow-[0_2px_6px_rgba(120,20,20,0.45)] ring-2 ring-[#f6faf7]">
        1
      </span>
      <span className="pointer-events-none absolute -right-0.5 -top-0.5 h-4 w-4 animate-ping rounded-full bg-[#e23b3b]/60" />
    </button>
  );
}
