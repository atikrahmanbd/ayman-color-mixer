"use client";

import { useLayoutEffect, useRef } from "react";

interface FitTextProps {
  text: string;
  maxSize: number;
  baseSize?: number;
  minSize?: number;
  className?: string;
}

// Keeps A Name On One Line. Only Sideways Overflow Is Clipped, So Letters Like g and y Keep Their Tails. Its Natural Size Follows The Screen Like clamp(baseSize, 5vw, maxSize), Then
// Shrinks Until The Name Fits The Width It Has
export function FitText({ text, maxSize, baseSize = 32, minSize = 18, className = "" }: FitTextProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const line = textRef.current;
    if (!box || !line) return;
    const fit = () => {
      const natural = Math.min(maxSize, Math.max(baseSize, window.innerWidth * 0.05));
      line.style.fontSize = `${natural}px`;
      const available = box.clientWidth;
      const needed = line.scrollWidth;
      if (needed > available && needed > 0) {
        line.style.fontSize = `${Math.max(minSize, Math.floor((natural * available) / needed))}px`;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [text, maxSize, baseSize, minSize]);

  return (
    <div ref={boxRef} className={`w-full overflow-x-clip pb-[0.12em] ${className}`}>
      <span ref={textRef} className="inline-block whitespace-nowrap" style={{ fontSize: baseSize }}>
        {text}
      </span>
    </div>
  );
}
