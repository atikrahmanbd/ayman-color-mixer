"use client";

import { useEffect, useRef, type Ref } from "react";
import type { BowlEntry } from "@/lib/use-bowl-mix";

interface MixingBowlProps {
  color: string;
  entries: BowlEntry[];
  dropTick: number;
  ref?: Ref<HTMLDivElement>;
}

const RIPPLE_LIMIT = 8;

// Seeded So The Little Paint Ripples Stay Put Between Renders Instead of Jumping Around
function placeRipples(entries: BowlEntry[]) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return entries.slice(-RIPPLE_LIMIT).map((entry) => {
    const cx = 90 + random() * 220;
    const cy = 112 + random() * 22;
    const rx = 7 + random() * 7;
    return { key: entry.name, hex: entry.hex, cx, cy, rx, ry: rx * 0.42 };
  });
}

export function MixingBowl({ color, entries, dropTick, ref }: MixingBowlProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const ripples = placeRipples(entries);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !dropTick) return;
    svg.classList.remove("bowl-pop");
    void svg.getBoundingClientRect();
    svg.classList.add("bowl-pop");
  }, [dropTick]);

  return (
    <div ref={ref} className="relative mx-auto aspect-[340/226] w-full max-w-[360px] md:max-w-none lg:max-w-[340px]">
      <svg ref={svgRef} viewBox="30 72 340 226" preserveAspectRatio="xMidYMid meet" aria-hidden="true" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="bowl-shine" cx="35%" cy="30%" r="70%">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset=".45" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bowl-body" x1="0" x2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".55" stopColor="#f1eef8" />
            <stop offset="1" stopColor="#d8d2e6" />
          </linearGradient>
        </defs>
        <ellipse cx="200" cy="284" rx="130" ry="12" fill="#000" opacity=".12" />
        <path d="M40 120 Q40 270 200 272 Q360 270 360 120 Z" fill="url(#bowl-body)" stroke="#cfc8df" strokeWidth="3" />
        <path d="M300 130 Q300 240 200 258 Q330 250 345 130 Z" fill="#000" opacity=".06" />
        <ellipse cx="200" cy="120" rx="160" ry="40" fill="#e6e1f0" stroke="#cfc8df" strokeWidth="3" />
        <ellipse className="paint-fill" cx="200" cy="124" rx="146" ry="32" fill={color} />
        <ellipse cx="200" cy="124" rx="146" ry="32" fill="url(#bowl-shine)" />
        <g>
          {ripples.map((ripple) => (
            <ellipse
              key={ripple.key}
              cx={ripple.cx.toFixed(1)}
              cy={ripple.cy.toFixed(1)}
              rx={ripple.rx.toFixed(1)}
              ry={ripple.ry.toFixed(1)}
              fill={ripple.hex}
              opacity=".55"
            />
          ))}
        </g>
        <path d="M70 140 Q76 210 130 240" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".7" />
      </svg>
    </div>
  );
}
