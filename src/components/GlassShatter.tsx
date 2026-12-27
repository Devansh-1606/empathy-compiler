import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

interface GlassShatterProps {
  origin: { x: number; y: number };
  onReload: () => void;
}

interface Point {
  x: number;
  y: number;
}

interface Shard {
  id: string;
  points: string;
  fill: string;
  dx: number;
  dy: number;
  rot: number;
  shardDelay: number;
  fell: boolean;
  fallX: number;
  fallY: number;
  spin: number;
  fallDelay: number;
  fallDuration: number;
}

interface Crack {
  points: string;
  delay: number;
}

interface ShardStyle extends CSSProperties {
  "--dx": string;
  "--dy": string;
  "--rot": string;
  "--shard-delay": string;
  "--fall-x": string;
  "--fall-y": string;
  "--spin": string;
  "--fall-delay": string;
  "--fall-duration": string;
}

interface CrackStyle extends CSSProperties {
  "--crack-delay": string;
}

interface ShatterGeometry {
  origin: Point;
  shards: Shard[];
  cracks: Crack[];
  impactRadius: number;
}

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pointList(points: Point[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

function buildGeometry(
  width: number,
  height: number,
  impact: { x: number; y: number },
): ShatterGeometry {
  const w = Math.max(width, 1);
  const h = Math.max(height, 1);
  const ox = Math.min(Math.max(impact.x, 0), w);
  const oy = Math.min(Math.max(impact.y, 0), h);
  const random = createRandom(981273);
  const tau = Math.PI * 2;

  const rawAngles: number[] = [];
  const rayCount = 18;
  for (let i = 0; i < rayCount; i++) {
    rawAngles.push(
      (i / rayCount) * tau + (random() - 0.5) * 0.2,
    );
  }

  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  for (const corner of corners) {
    rawAngles.push(Math.atan2(corner.y - oy, corner.x - ox));
  }

  const normalized = rawAngles
    .map((angle) => ((angle % tau) + tau) % tau)
    .sort((a, b) => a - b);

  const angles: number[] = [];
  for (const angle of normalized) {
    const previous = angles[angles.length - 1];
    if (previous === undefined || angle - previous > 0.055) {
      angles.push(angle);
    }
  }
  if (
    angles.length > 1 &&
    angles[0] + tau - angles[angles.length - 1] < 0.055
  ) {
    angles.pop();
  }

  const rays = angles.map((angle) => {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tx =
      dx > 1e-6
        ? (w - ox) / dx
        : dx < -1e-6
          ? (0 - ox) / dx
          : Number.POSITIVE_INFINITY;
    const ty =
      dy > 1e-6
        ? (h - oy) / dy
        : dy < -1e-6
          ? (0 - oy) / dy
          : Number.POSITIVE_INFINITY;
    const edgeDistance = Math.min(Math.abs(tx), Math.abs(ty));

    const f1 = 0.09 + random() * 0.05;
    const f2 = 0.31 + random() * 0.14;
    const jitter1 = (random() * 2 - 1) * Math.min(edgeDistance * 0.035, 24);
    const jitter2 = (random() * 2 - 1) * Math.min(edgeDistance * 0.05, 42);
    const perpX = -dy;
    const perpY = dx;

    const makePoint = (t: number, jitter: number): Point => ({
      x: Math.min(
        Math.max(ox + dx * edgeDistance * t + perpX * jitter, 0),
        w,
      ),
      y: Math.min(
        Math.max(oy + dy * edgeDistance * t + perpY * jitter, 0),
        h,
      ),
    });

    return {
      p1: makePoint(f1, jitter1),
      p2: makePoint(f2, jitter2),
      edge: makePoint(1, 0),
    };
  });

  const origin: Point = { x: ox, y: oy };
  const shards: Shard[] = [];
  const cracks: Crack[] = [];

  rays.forEach((ray, index) => {
    cracks.push({
      points: pointList([origin, ray.p1, ray.p2, ray.edge]),
      delay: 0.015 + index * 0.005,
    });
  });

  for (let i = 0; i < rays.length; i++) {
    const a = rays[i];
    const b = rays[(i + 1) % rays.length];
    const rings: Point[][] = [
      [origin, a.p1, b.p1],
      [a.p1, a.p2, b.p2, b.p1],
      [a.p2, a.edge, b.edge, b.p2],
    ];

    rings.forEach((points, ringIndex) => {
      const isOuter = ringIndex === 2;
      const fell =
        random() < (isOuter ? 0.32 : ringIndex === 1 ? 0.12 : 0.04);

      shards.push({
        id: `${i}-${ringIndex}`,
        points: pointList(points),
        fill: `url(#glass-fill-${(i + ringIndex * 2) % 4})`,
        dx: (random() * 2 - 1) * 8,
        dy: (random() * 2 - 1) * 8,
        rot: (random() * 2 - 1) * 2.4,
        shardDelay: 0.02 + random() * 0.12,
        fell,
        fallX: (random() * 2 - 1) * Math.min(w * 0.22, 260),
        fallY: h + 120 + random() * 260,
        spin: (random() * 2 - 1) * 125,
        fallDelay: 0.24 + random() * 0.75,
        fallDuration: 1 + random() * 1.15,
      });
    });
  }

  return {
    origin,
    shards,
    cracks,
    impactRadius: Math.max(80, Math.min(190, Math.min(w, h) * 0.22)),
  };
}

export function GlassShatter({ origin, onReload }: GlassShatterProps) {
  const [size, setSize] = useState(() => ({
    w: typeof window === "undefined" ? 1440 : window.innerWidth,
    h: typeof window === "undefined" ? 900 : window.innerHeight,
  }));

  useEffect(() => {
    const handleResize = () => {
      setSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const geometry = useMemo(
    () => buildGeometry(size.w, size.h, origin),
    [size.w, size.h, origin],
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shatter-title"
      className="glass-shatter fixed inset-0 z-50 select-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-[#06141d]/55 backdrop-blur-[2px]" />

      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${size.w} ${size.h}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="glass-fill-0" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#bfe3f2" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#7fb4c9" stopOpacity="0.24" />
          </linearGradient>
          <linearGradient id="glass-fill-1" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#d9f3ff" stopOpacity="0.26" />
            <stop offset="60%" stopColor="#8ebfd4" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.22" />
          </linearGradient>
          <linearGradient id="glass-fill-2" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8fc3d8" stopOpacity="0.26" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#cbeaf7" stopOpacity="0.26" />
          </linearGradient>
          <linearGradient id="glass-fill-3" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#79aec4" stopOpacity="0.16" />
          </linearGradient>
          <radialGradient id="glass-impact" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="30%" stopColor="#e5f7ff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#bfe8ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle
          className="glass-impact"
          cx={geometry.origin.x}
          cy={geometry.origin.y}
          r={geometry.impactRadius}
          fill="url(#glass-impact)"
        />

        {geometry.shards.map((shard) => {
          const style: ShardStyle = {
            "--dx": `${shard.dx.toFixed(2)}px`,
            "--dy": `${shard.dy.toFixed(2)}px`,
            "--rot": `${shard.rot.toFixed(2)}deg`,
            "--shard-delay": `${shard.shardDelay.toFixed(3)}s`,
            "--fall-x": `${shard.fallX.toFixed(1)}px`,
            "--fall-y": `${shard.fallY.toFixed(1)}px`,
            "--spin": `${shard.spin.toFixed(1)}deg`,
            "--fall-delay": `${shard.fallDelay.toFixed(3)}s`,
            "--fall-duration": `${shard.fallDuration.toFixed(3)}s`,
          };
          return (
            <polygon
              key={shard.id}
              points={shard.points}
              fill={shard.fill}
              className={`glass-shard ${shard.fell ? "glass-shard-fall" : ""}`}
              style={style}
            />
          );
        })}

        {geometry.cracks.map((crack, index) => {
          const style: CrackStyle = {
            "--crack-delay": `${crack.delay.toFixed(3)}s`,
          };
          return (
            <polyline
              key={`crack-${index}`}
              points={crack.points}
              pathLength={1}
              className="glass-crack"
              style={style}
            />
          );
        })}
      </svg>

      <div className="glass-flash pointer-events-none absolute inset-0 bg-white" />

      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
        <div className="glass-message pointer-events-auto w-[min(92vw,430px)] rounded-[26px] border border-white/30 bg-[#0c202b]/80 p-6 text-center text-[#f2fbff] shadow-[0_24px_80px_rgba(0,0,0,0.58)] backdrop-blur-md">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 text-[#ffd2d2]">
            <TriangleAlert className="h-6 w-6" />
          </div>
          <h2
            id="shatter-title"
            className="text-[19px] font-bold tracking-tight"
          >
            You shattered the screen.
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#c6dbe5]">
            Told you not to press it. Reload the page to put the glass back
            together.
          </p>
          <button
            type="button"
            autoFocus
            onClick={onReload}
            className="mt-5 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/40 bg-white/15 px-5 text-[12.5px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-white/25 active:scale-95"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Reload page</span>
          </button>
          <p className="mt-3 text-[11px] text-[#93aebb]">
            or press F5 / Ctrl+R
          </p>
        </div>
      </div>
    </div>
  );
}
