"use client";

import { FlaskIcon } from "@phosphor-icons/react";
import { ThemeToggle } from "./theme-toggle";

const RAINBOW = ["#ff5d73", "#ff9f1c", "#ffd23f", "#3cb371", "#1e90ff", "#9966cc"];

// The Badge Takes On The Current Mix, So The Header Changes Color Along With The Flask
export function AppHeader({ color }: { color: string }) {
  return (
    <header className="mb-4 flex items-center gap-3">
      <span
        className="grid h-14 w-14 flex-none place-items-center rounded-[18px] border-2 border-line text-white shadow-[inset_0_-6px_10px_rgba(0,0,0,.15),inset_0_6px_10px_rgba(255,255,255,.3)] transition-colors duration-500"
        style={{ background: color }}
      >
        <FlaskIcon size={30} weight="fill" className="drop-shadow-[0_1px_1px_rgba(0,0,0,.35)]" />
      </span>
      <div className="flex-1 leading-none">
        <div className="mb-1 text-[13px] font-extrabold tracking-[0.14em] text-sub uppercase">Ayman&apos;s</div>
        <h1 className="font-display text-[clamp(28px,4vw,36px)] font-semibold leading-none">
          Color{" "}
          <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(90deg, ${RAINBOW.join(", ")})` }}>
            Mixer
          </span>
        </h1>
      </div>
      <ThemeToggle />
    </header>
  );
}
