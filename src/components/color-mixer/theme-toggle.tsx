"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { setTheme, useTheme, type Theme } from "@/lib/theme";

const OPTIONS: { theme: Theme; label: string; Icon: typeof SunIcon }[] = [
  { theme: "light", label: "Light", Icon: SunIcon },
  { theme: "dark", label: "Dark", Icon: MoonIcon },
];

export function ThemeToggle() {
  const current = useTheme();
  return (
    <div role="radiogroup" aria-label="Theme" className="flex flex-none gap-1 rounded-full border-2 border-line bg-soft p-1">
      {OPTIONS.map(({ theme, label, Icon }) => (
        <button
          key={theme}
          type="button"
          role="radio"
          aria-checked={current === theme}
          aria-label={label}
          onClick={() => setTheme(theme)}
          className="grid h-10 w-10 place-items-center rounded-full text-sub transition active:scale-90 aria-checked:bg-ink aria-checked:text-bg"
        >
          <Icon size={20} weight="fill" />
        </button>
      ))}
    </div>
  );
}
