"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { mixerActions, useMixerState } from "@/lib/mixer-store";
import { useBowlMix } from "@/lib/use-bowl-mix";
import { VESSEL_BY_ID } from "@/lib/vessels";
import { sayClips } from "@/lib/voice";
import { BowlPanel } from "./bowl-panel";
import { MixDock } from "./mix-dock";
import { PaintPicker } from "./paint-picker";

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
  const vessel = VESSEL_BY_ID[state.vessel];
  const mix = useBowlMix(state.items, vessel.noun);
  const vesselRef = useRef<HTMLDivElement>(null);
  const isVesselOffScreen = useIsOffScreen(vesselRef);
  const canUndo = state.history.length > 0;

  const handleSay = useCallback(() => sayClips(mix.speech), [mix.speech]);
  const handleHear = useCallback((name: string) => sayClips([name]), []);
  const handleShowBowl = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <>
      <main className="mx-auto grid max-w-[1300px] items-start gap-4 px-[max(16px,3vw)] pb-32 pt-[max(18px,env(safe-area-inset-top))] lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-7 lg:pb-10">
        <section aria-label="Mixing Container" className="lg:sticky lg:top-3.5">
          <h1 className="mb-3.5 font-display text-[clamp(30px,4.5vw,42px)] font-semibold leading-[1.1]">
            Ayman&apos;s Color Mixer
          </h1>
          <BowlPanel
            mix={mix}
            vessel={vessel}
            dropTick={state.dropTick}
            canUndo={canUndo}
            isExample={state.isExample}
            onSay={handleSay}
            vesselRef={vesselRef}
          />
        </section>
        <PaintPicker counts={mix.counts} onAdd={mixerActions.add} onHear={handleHear} />
      </main>
      <MixDock mix={mix} isVisible={isVesselOffScreen} dropTick={state.dropTick} canUndo={canUndo} onShowBowl={handleShowBowl} />
    </>
  );
}
