"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { mixerActions, useMixerState } from "@/lib/mixer-store";
import { useBowlMix } from "@/lib/use-bowl-mix";
import { BowlPanel } from "./bowl-panel";
import { MixDock } from "./mix-dock";
import { PaintPicker } from "./paint-picker";

function speak(text: string) {
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1.15;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  } catch {
    // Some Browsers Have No Speech Voice; The Button Then Simply Does Nothing
  }
}

function useIsOffScreen(ref: RefObject<HTMLElement | null>) {
  const [isOffScreen, setIsOffScreen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setIsOffScreen(!entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return isOffScreen;
}

export function ColorMixer() {
  const state = useMixerState();
  const mix = useBowlMix(state.items);
  const bowlRef = useRef<HTMLDivElement>(null);
  const isBowlOffScreen = useIsOffScreen(bowlRef);
  const canUndo = state.history.length > 0;

  const handleSay = useCallback(() => speak(mix.speech), [mix.speech]);
  const handleShowBowl = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <>
      <main className="mx-auto grid max-w-[1300px] items-start gap-4 px-[max(16px,3vw)] pb-32 pt-[max(18px,env(safe-area-inset-top))] lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-7 lg:pb-10">
        <section aria-label="Mixing Bowl" className="lg:sticky lg:top-3.5">
          <h1 className="mb-3.5 font-display text-[clamp(30px,4.5vw,44px)] font-bold leading-[1.05] tracking-tight">
            Ayman&apos;s Color Mixer
          </h1>
          <BowlPanel
            mix={mix}
            dropTick={state.dropTick}
            canUndo={canUndo}
            isExample={state.isExample}
            onSay={handleSay}
            bowlRef={bowlRef}
          />
        </section>
        <PaintPicker counts={mix.counts} onAdd={mixerActions.add} />
      </main>
      <MixDock mix={mix} isVisible={isBowlOffScreen} dropTick={state.dropTick} canUndo={canUndo} onShowBowl={handleShowBowl} />
    </>
  );
}
