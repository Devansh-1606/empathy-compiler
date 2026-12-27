import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Sparkles } from "lucide-react";
import { Snowfall } from "./Snowfall";

interface CurtainStageProps {
  enabled: boolean;
  children: ReactNode;
}

interface Offset {
  x: number;
  y: number;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
}

interface PhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  stiffness: number;
  damping: number;
  mode: "idle" | "drag" | "spring";
  running: boolean;
  rafId: number;
  lastTime: number;
}

const OPEN_X_RATIO = 0.78;
const OPEN_Y_RATIO = 0.7;
const OPEN_THRESHOLD = 0.34;
const MAX_POSITIVE_X = 26;
const MAX_POSITIVE_Y = 22;
const DRAG_STIFFNESS = 520;
const DRAG_DAMPING = 36;
const SPRING_OPEN_STIFFNESS = 110;
const SPRING_OPEN_DAMPING = 14;
const SPRING_CLOSE_STIFFNESS = 140;
const SPRING_CLOSE_DAMPING = 16;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getOpenOffset(): Offset {
  return {
    x: -Math.round(window.innerWidth * OPEN_X_RATIO),
    y: -Math.round(window.innerHeight * OPEN_Y_RATIO),
  };
}

function rubberBand(rawX: number, rawY: number): Offset {
  const maxX = window.innerWidth * 0.88;
  const maxY = window.innerHeight * 0.8;
  return {
    x: rawX > 0 ? Math.min(rawX * 0.16, MAX_POSITIVE_X) : Math.max(rawX, -maxX),
    y: rawY > 0 ? Math.min(rawY * 0.16, MAX_POSITIVE_Y) : Math.max(rawY, -maxY),
  };
}

export function CurtainStage({ enabled, children }: CurtainStageProps) {
  const [dragging, setDragging] = useState(false);
  const [open, setOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const backstageRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const reduceMotionRef = useRef(false);
  const physicsRef = useRef<PhysicsState>({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    targetX: 0,
    targetY: 0,
    stiffness: SPRING_OPEN_STIFFNESS,
    damping: SPRING_OPEN_DAMPING,
    mode: "idle",
    running: false,
    rafId: 0,
    lastTime: 0,
  });

  const applyVisual = useCallback(() => {
    const p = physicsRef.current;
    const stage = stageRef.current;
    if (!stage) return;

    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);
    const pullRatio = Math.hypot(p.x / w, p.y / h);
    const engage = clamp(pullRatio / 0.28, 0, 1);
    const speed = Math.hypot(p.vx, p.vy);
    const rotation = clamp(p.x / 300 + p.vx * 0.006, -4, 4);

    stage.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(
      2,
    )}px, 0) rotate(${rotation.toFixed(3)}deg)`;
    stage.style.borderRadius = `0 0 ${(56 * engage).toFixed(1)}px 0`;
    stage.style.boxShadow = `-${(26 * engage).toFixed(1)}px -${(
      26 * engage
    ).toFixed(1)}px ${(64 * engage).toFixed(1)}px rgba(2, 10, 16, ${(
      0.55 * engage
    ).toFixed(3)})`;

    if (backstageRef.current) {
      backstageRef.current.style.transform = `translate3d(${(-p.x * 0.08).toFixed(
        2,
      )}px, ${(-p.y * 0.08).toFixed(2)}px, 0) scale(1.06)`;
    }

    if (sheenRef.current) {
      sheenRef.current.style.opacity = clamp(
        engage * 0.65 + Math.min(speed / 2600, 0.35),
        0,
        1,
      ).toFixed(3);
    }
  }, []);

  const startLoop = useCallback(
    (mode: "drag" | "spring") => {
      const p = physicsRef.current;
      p.mode = mode;
      if (p.running) return;
      p.running = true;
      p.lastTime = performance.now();

      const tick = (now: number) => {
        const q = physicsRef.current;
        if (!q.running) return;

        const elapsed = Math.max(0.001, (now - q.lastTime) / 1000);
        q.lastTime = now;
        const frameDt = Math.min(elapsed, 0.032);
        const steps = Math.max(1, Math.ceil(frameDt / (1 / 120)));
        const h = frameDt / steps;

        for (let i = 0; i < steps; i++) {
          const ax = (q.targetX - q.x) * q.stiffness - q.vx * q.damping;
          const ay = (q.targetY - q.y) * q.stiffness - q.vy * q.damping;
          q.vx += ax * h;
          q.vy += ay * h;
          q.x += q.vx * h;
          q.y += q.vy * h;

          // The curtain frame bounces back a little when it hits the edge.
          if (q.x > MAX_POSITIVE_X) {
            q.x = MAX_POSITIVE_X;
            if (q.vx > 0) q.vx = -q.vx * 0.34;
          }
          if (q.y > MAX_POSITIVE_Y) {
            q.y = MAX_POSITIVE_Y;
            if (q.vy > 0) q.vy = -q.vy * 0.34;
          }
        }

        applyVisual();

        const dist = Math.hypot(q.targetX - q.x, q.targetY - q.y);
        const speed = Math.hypot(q.vx, q.vy);
        const settled = dist < 0.35 && speed < 2.2;

        if (q.mode === "spring" && settled) {
          q.x = q.targetX;
          q.y = q.targetY;
          q.vx = 0;
          q.vy = 0;
          q.running = false;
          q.mode = "idle";
          applyVisual();
          return;
        }

        if (q.mode === "drag" && settled) {
          q.running = false;
          return;
        }

        q.rafId = requestAnimationFrame(tick);
      };

      p.rafId = requestAnimationFrame(tick);
    },
    [applyVisual],
  );

  const closeCurtain = useCallback(() => {
    setOpen(false);
    const p = physicsRef.current;
    p.targetX = 0;
    p.targetY = 0;
    p.stiffness = SPRING_CLOSE_STIFFNESS;
    p.damping = SPRING_CLOSE_DAMPING;

    if (reduceMotionRef.current) {
      p.x = 0;
      p.y = 0;
      p.vx = 0;
      p.vy = 0;
      p.running = false;
      p.mode = "idle";
      applyVisual();
      return;
    }

    startLoop("spring");
  }, [applyVisual, startLoop]);

  useEffect(() => {
    if (!enabled) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reduceMotionRef.current = media.matches;
    };
    sync();
    media.addEventListener("change", sync);
    applyVisual();

    const physics = physicsRef.current;
    return () => {
      media.removeEventListener("change", sync);
      physics.running = false;
      cancelAnimationFrame(physics.rafId);
      physics.mode = "idle";
    };
  }, [enabled, applyVisual]);

  useEffect(() => {
    if (!enabled) return;
    const onResize = () => {
      const p = physicsRef.current;
      if (open) {
        const next = getOpenOffset();
        p.targetX = next.x;
        p.targetY = next.y;
        if (reduceMotionRef.current) {
          p.x = next.x;
          p.y = next.y;
          p.vx = 0;
          p.vy = 0;
          applyVisual();
        } else {
          startLoop("spring");
        }
      } else {
        applyVisual();
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [enabled, open, applyVisual, startLoop]);

  useEffect(() => {
    if (!enabled || !open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeCurtain();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, open, closeCurtain]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled || open) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const p = physicsRef.current;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: p.x,
      originY: p.y,
    };
    p.mode = "drag";
    p.stiffness = DRAG_STIFFNESS;
    p.damping = DRAG_DAMPING;
    p.targetX = p.x;
    p.targetY = p.y;
    p.vx *= 0.35;
    p.vy *= 0.35;
    setDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const p = physicsRef.current;
    const rawX = drag.originX + (event.clientX - drag.startX);
    const rawY = drag.originY + (event.clientY - drag.startY);
    const next = rubberBand(rawX, rawY);
    p.targetX = next.x;
    p.targetY = next.y;

    if (reduceMotionRef.current) {
      p.x = next.x;
      p.y = next.y;
      p.vx = 0;
      p.vy = 0;
      applyVisual();
      return;
    }

    startLoop("drag");
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const p = physicsRef.current;
    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);
    const target = getOpenOffset();
    const targetLength = Math.max(Math.hypot(target.x, target.y), 1);
    const ux = target.x / targetLength;
    const uy = target.y / targetLength;
    const pull = Math.hypot(p.x / w, p.y / h);
    const velocityTowardOpen = p.vx * ux + p.vy * uy;
    const shouldOpen =
      pull > OPEN_THRESHOLD || velocityTowardOpen > 700;

    setOpen(shouldOpen);

    if (reduceMotionRef.current) {
      p.targetX = shouldOpen ? target.x : 0;
      p.targetY = shouldOpen ? target.y : 0;
      p.x = p.targetX;
      p.y = p.targetY;
      p.vx = 0;
      p.vy = 0;
      p.running = false;
      p.mode = "idle";
      applyVisual();
      return;
    }

    if (shouldOpen) {
      p.targetX = target.x;
      p.targetY = target.y;
      p.stiffness = SPRING_OPEN_STIFFNESS;
      p.damping = SPRING_OPEN_DAMPING;
    } else {
      p.targetX = 0;
      p.targetY = 0;
      p.stiffness = SPRING_CLOSE_STIFFNESS;
      p.damping = SPRING_CLOSE_DAMPING;
    }

    startLoop("spring");
  };

  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#07161f] ${
        dragging ? "cursor-grabbing select-none" : ""
      }`}
    >
      <div
        ref={backstageRef}
        className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_78%_78%,#365c6b_0%,#142f3c_42%,#07161f_100%)]"
        style={{ transform: "scale(1.06)", transformOrigin: "center" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#64b6b0]/20 blur-[100px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-10 top-1/4 h-72 w-72 rounded-full bg-[#e8c36a]/15 blur-[110px]"
        />
        <Snowfall />
        <div className="relative z-10 flex h-full w-full items-center justify-center p-6">
          <div className="max-w-[560px] text-center text-[#eefaff]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-[#e8c36a]">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="mt-4 text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#8fc4cf]">
              Hidden backstage · Bhopal edition
            </p>
            <blockquote className="mt-4 rounded-[24px] border border-white/15 bg-white/[0.07] px-6 py-5 shadow-[0_20px_60px_rgba(2,10,16,0.35)] backdrop-blur-sm">
              <p className="text-[17px] font-semibold leading-relaxed tracking-tight text-[#f4fbff] sm:text-[19px]">
                Koi Bhopal mein kahin jaaye na jaaye, Christmas pe DB Mall
                jaana nahi bhoolta! 😂
              </p>
            </blockquote>
            <button
              type="button"
              autoFocus={open}
              onClick={closeCurtain}
              className="mt-5 inline-flex h-10 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-white/12 px-5 text-[12px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-white/20 active:scale-95"
            >
              Close curtain
            </button>
            <p className="mt-3 text-[11px] text-[#8fb0bd]">
              or press Esc to let the curtain fall
            </p>
          </div>
        </div>
      </div>

      <div
        ref={stageRef}
        className="curtain-stage absolute inset-0 z-10 overflow-hidden"
      >
        {children}

        <div
          ref={sheenRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[30]"
          style={{
            opacity: 0,
            background:
              "linear-gradient(270deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.08) 2.5%, transparent 10%), linear-gradient(0deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.06) 2.5%, transparent 10%), linear-gradient(270deg, rgba(2,10,16,0.35) 0%, transparent 16%), linear-gradient(0deg, rgba(2,10,16,0.35) 0%, transparent 16%)",
          }}
        />

        <div
          aria-hidden="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onLostPointerCapture={finishDrag}
          className={`group absolute bottom-0 right-0 z-[44] h-24 w-24 touch-none select-none ${
            open
              ? "pointer-events-none"
              : "cursor-grab active:cursor-grabbing"
          }`}
        >
          <div className="curtain-corner-hint pointer-events-none absolute bottom-3 right-3 h-6 w-6 rounded-br-[10px] border-b-2 border-r-2 border-white/40 opacity-40 transition-opacity duration-200 group-hover:opacity-90 group-active:opacity-0" />
          <div className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/35 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/70 opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100">
            drag
          </div>
        </div>
      </div>
    </div>
  );
}
