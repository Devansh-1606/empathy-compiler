import type { CSSProperties } from "react";

type FlakeStyle = CSSProperties & {
  "--flake-x": string;
  "--flake-size": string;
  "--flake-duration": string;
  "--flake-delay": string;
  "--flake-drift": string;
  "--flake-opacity": string;
  "--flake-blur": string;
  "--flake-sway": string;
};

function createFlakes(count: number, seed: number): FlakeStyle[] {
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };

  return Array.from({ length: count }, () => {
    const size = 2.5 + random() * 4.5;
    const duration = 9 + random() * 15;
    const blur = random() > 0.72 ? 0.8 + random() * 1.2 : 0;

    return {
      "--flake-x": `${(random() * 100).toFixed(2)}%`,
      "--flake-size": `${size.toFixed(2)}px`,
      "--flake-duration": `${duration.toFixed(2)}s`,
      "--flake-delay": `${(-random() * duration).toFixed(2)}s`,
      "--flake-drift": `${((random() * 2 - 1) * 18).toFixed(2)}vw`,
      "--flake-opacity": (0.45 + random() * 0.5).toFixed(2),
      "--flake-blur": `${blur.toFixed(2)}px`,
      "--flake-sway": `${(2.8 + random() * 3.6).toFixed(2)}s`,
    };
  });
}

const FLAKES = createFlakes(64, 20261227);

export function Snowfall() {
  return (
    <div
      aria-hidden="true"
      className="snowfall pointer-events-none absolute inset-0 overflow-hidden"
    >
      {FLAKES.map((style, index) => (
        <span key={index} className="snow-flake-fall" style={style}>
          <span className="snow-flake-sway">
            <span className="snow-flake" />
          </span>
        </span>
      ))}
    </div>
  );
}
