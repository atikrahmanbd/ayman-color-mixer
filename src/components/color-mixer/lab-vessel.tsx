"use client";

import { useEffect, useRef, type Ref } from "react";
import { liquidLevel, type Vessel } from "@/lib/vessels";

interface LabVesselProps {
  vessel: Vessel;
  color: string;
  drops: number;
  dropTick: number;
  ref?: Ref<HTMLDivElement>;
}

const WAVE_PATH = "M-300 0 Q-262.5 -7 -225 0 T-150 0 T-75 0 T0 0 T75 0 T150 0 T225 0 T300 0 T375 0 T450 0 T525 0 T600 0 V420 H-300 Z";
const GLASS_STROKE = "#b8c2d6";
const BUBBLES = [
  { cx: 120, r: 4, delay: "0s" },
  { cx: 160, r: 3, delay: "1.1s" },
  { cx: 142, r: 5, delay: "2.3s" },
  { cx: 178, r: 3.5, delay: "3.2s" },
];

function restartAnimation(element: Element | null, className: string) {
  if (!element) return;
  element.classList.remove(className);
  void element.getBoundingClientRect();
  element.classList.add(className);
}

export function LabVessel({ vessel, color, drops, dropTick, ref }: LabVesselProps) {
  const sloshRef = useRef<SVGGElement>(null);
  const level = liquidLevel(vessel, drops);
  const clipId = `vessel-inner-${vessel.id}`;
  const bubbleRise = Math.max(30, vessel.liquidBottom - level - 12);

  useEffect(() => {
    if (dropTick) restartAnimation(sloshRef.current, "liquid-slosh");
  }, [dropTick]);

  return (
    <div ref={ref} className="relative mx-auto aspect-[300/320] w-full max-w-[210px] sm:max-w-[260px]">
      <svg viewBox="0 0 300 320" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <path d={vessel.inner} />
          </clipPath>
          <linearGradient id="glass-body" x1="0" x2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".55" />
            <stop offset=".5" stopColor="#ffffff" stopOpacity=".18" />
            <stop offset="1" stopColor="#dfe5f0" stopOpacity=".5" />
          </linearGradient>
          <linearGradient id="liquid-depth" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".22" />
            <stop offset=".35" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity=".22" />
          </linearGradient>
        </defs>

        <ellipse cx="150" cy="300" rx="110" ry="10" fill="#000" opacity=".1" />
        <path d={vessel.inner} fill="url(#glass-body)" />

        <g clipPath={`url(#${clipId})`}>
          <g ref={sloshRef} style={{ transformOrigin: `150px ${level}px` }}>
            <g className="liquid-level" style={{ transform: `translateY(${level}px)` }}>
              <path d={WAVE_PATH} className="paint-fill wave-back" fill={color} opacity=".6" />
              <path d={WAVE_PATH} className="paint-fill wave-front" fill={color} stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
              <rect x="-300" y="-8" width="900" height="300" fill="url(#liquid-depth)" />
            </g>
          </g>
          {drops > 0 &&
            BUBBLES.map((bubble) => (
              <circle
                key={bubble.cx}
                className="liquid-bubble"
                cx={bubble.cx}
                cy={vessel.liquidBottom - 8}
                r={bubble.r}
                fill="#fff"
                style={{ animationDelay: bubble.delay, ["--rise" as string]: `-${bubbleRise}px` }}
              />
            ))}
        </g>

        {vessel.marks.map((mark) => (
          <line key={mark.y} x1={mark.x1} x2={mark.x2} y1={mark.y} y2={mark.y} stroke={GLASS_STROKE} strokeWidth="3" strokeLinecap="round" opacity=".9" />
        ))}
        <path d={vessel.highlight} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".65" />
        <path d={vessel.outline} fill="none" stroke={GLASS_STROKE} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
        {vessel.rim && (
          <rect {...vessel.rim} rx={vessel.rim.height / 2} fill="#eef1f7" stroke={GLASS_STROKE} strokeWidth="4" />
        )}
      </svg>
    </div>
  );
}

export function VesselThumb({ vessel }: { vessel: Vessel }) {
  return (
    <svg viewBox="0 0 300 320" aria-hidden="true" className="h-7 w-7">
      <path d={vessel.inner} fill="currentColor" opacity=".18" />
      <path d={vessel.outline} fill="none" stroke="currentColor" strokeWidth="20" strokeLinejoin="round" strokeLinecap="round" />
      {vessel.rim && <rect {...vessel.rim} rx={vessel.rim.height / 2} fill="currentColor" />}
    </svg>
  );
}
