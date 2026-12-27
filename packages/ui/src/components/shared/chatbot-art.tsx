"use client";

import { motion, useReducedMotion } from "framer-motion";

import { cn } from "../../lib/utils";

const STRANDS = Array.from({ length: 22 }, (_, i) => i);
/** The primary colour, thinned over the surface behind it. */
const tint = (percent: number) => `color-mix(in oklab, var(--primary) ${percent}%, var(--surface))`;
const TINTS = [tint(45), tint(85), tint(25), tint(65)];

/** The swirl on the "Talk" tile: strands of flat colour sweeping around one corner. */
export const ChatbotSwirl = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    className={cn("pointer-events-none", className)}
    fill="none"
    preserveAspectRatio="xMidYMin slice"
    viewBox="0 24 200 200"
  >
    {STRANDS.map((i) => (
      <path
        d={`M${-20 + i * 2} ${62 + i * 5} C ${46 + i * 2} ${128 + i * 3}, ${132 + i * 3} ${104 + i * 2}, ${118 + i * 4} ${-24 - i}`}
        key={i}
        opacity={0.35 + ((i * 7) % 10) / 16}
        stroke={TINTS[(i * 3) % TINTS.length]}
        strokeLinecap="round"
        strokeWidth={2 + ((i * 5) % 7)}
      />
    ))}
  </svg>
);

/** Soft drifting ribbons behind the voice screen. Still when reduced motion is asked for. */
export const ChatbotRibbons = ({ active }: { active: boolean }) => {
  const reduce = useReducedMotion();
  const drift = (y: number, rotate: number) =>
    reduce || !active ? undefined : { y: [0, y, 0], rotate: [0, rotate, 0] };
  const ribbons = [
    { d: "M-40 40 C 90 90, 40 260, 180 330 S 200 560, 60 700", c: tint(40), w: 120 },
    { d: "M60 -60 C 210 80, 120 240, 270 380 S 330 620, 220 760", c: tint(20), w: 150 },
    { d: "M330 -40 C 250 160, 400 280, 320 470 S 380 660, 330 760", c: tint(28), w: 170 },
    { d: "M120 -20 C 150 170, 260 260, 190 420 S 240 600, 160 720", c: "var(--surface)", w: 26 },
  ];
  return (
    <div aria-hidden className="bg-primary-soft absolute inset-0 overflow-hidden">
      <svg
        className="size-full scale-110 opacity-80 blur-2xl"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 400 700"
      >
        {ribbons.map(({ d, c, w }, i) => (
          <motion.path
            animate={drift(i % 2 ? 26 : -26, i % 2 ? 4 : -4)}
            d={d}
            key={d}
            stroke={c}
            strokeLinecap="round"
            strokeWidth={w}
            transition={{ duration: 7 + i * 2, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
      </svg>
    </div>
  );
};
