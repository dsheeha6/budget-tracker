"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Penny, { type PennyMood } from "@/components/Penny";
import { finishTour } from "@/app/(app)/tour-actions";

// Penny's tour of Home after setup: dims the screen, spotlights one real part
// of the page at a time (found by its data-tour attribute) and explains it.
const STOPS: { target: string; title: string; body: string; mood: PennyMood; demo?: boolean }[] = [
  {
    target: "month",
    title: "Your month at a glance",
    body: "What you've spent and what's left. I update it every time you log something. I see everything.",
    mood: "teaching",
  },
  {
    target: "categories",
    title: "Your categories",
    body: "Each bar fills up as you spend. Blue means you're doing great. Tap one to see what you bought.",
    mood: "teaching",
  },
  {
    target: "categories",
    title: "And if you go over…",
    body: "…I show up looking like this. Every. Single. Time. You can mute me in Settings, but I'll know.",
    mood: "angry",
    demo: true,
  },
  {
    target: "add",
    title: "Log a purchase",
    body: "Tap + whenever you buy something. That's the whole job. Class dismissed!",
    mood: "teaching",
  },
];

type Box = { top: number; left: number; width: number; height: number };
const PAD = 8;

export default function HomeTour() {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [done, setDone] = useState(false);
  const stop = STOPS[i];

  const measure = useCallback(() => {
    const el = document.querySelector<HTMLElement>(`[data-tour="${stop.target}"]`);
    if (!el) return setBox(null);
    const r = el.getBoundingClientRect();
    // A tall section (all the categories) only needs its first screenful lit.
    const height = Math.min(r.height, window.innerHeight * 0.36);
    setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: height + PAD * 2 });
  }, [stop.target]);

  // Bring this stop's part of Home into view, then keep the spotlight on it.
  useLayoutEffect(() => {
    if (done) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${stop.target}"]`);
    if (el && getComputedStyle(el).position !== "fixed") {
      const top = el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.12;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    // Measure on the next frame, and again once the smooth scroll has settled.
    const raf = requestAnimationFrame(measure);
    const t = setTimeout(measure, 450);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [stop.target, done, measure]);

  useEffect(() => {
    if (done) return;
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [done, measure]);

  if (done) return null;

  const end = () => {
    setDone(true);
    void finishTour();
  };
  const last = i === STOPS.length - 1;
  // Popup sits at the bottom edge when the spotlight is in the top half of
  // the screen, at the top edge otherwise, so it never runs off-screen.
  const atBottom = !box || box.top + box.height / 2 < window.innerHeight / 2;
  const popupPos: React.CSSProperties = atBottom
    ? { bottom: "calc(1rem + env(safe-area-inset-bottom))" }
    : { top: "calc(1rem + env(safe-area-inset-top))" };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Penny's tour of Home">
      {/* Dim everything except the spotlight; clicks outside the popup do nothing. */}
      <div
        className="pointer-events-none fixed rounded-[22px] border-[3px] border-brand-yellow transition-all duration-300"
        style={{
          ...(box ?? { top: 0, left: 0, width: 0, height: 0 }),
          boxShadow: "0 0 0 9999px rgba(27,25,22,.58)",
        }}
      />
      <div className="fixed inset-x-4 mx-auto max-w-md transition-all duration-300" style={popupPos}>
        <div className="card">
          <div className="flex items-start gap-3">
            <Penny size={60} mood={stop.mood} cap />
            <div className="flex-1">
              <p className="font-hand text-lg font-bold">{stop.title}</p>
              <p className="mt-1 font-note text-[22px] leading-tight">{stop.body}</p>
            </div>
          </div>
          {stop.demo && (
            <div className="mt-3 rounded-2xl border-2 border-dashed border-ink/40 p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-hand font-bold">🍔 Eating out</span>
                <span>
                  <b>$276.10</b> <span className="text-ink-soft">/ $250</span>
                </span>
              </div>
              <div className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-ink bg-card p-[2px]">
                <div className="h-full w-full rounded-full bg-brand-red" />
              </div>
              <p className="mt-1.5 text-sm font-semibold text-brand-red">$26.10 over</p>
            </div>
          )}
          <div className="mt-3 flex items-center gap-2">
            <span className="flex-1 text-sm font-semibold text-ink-soft">
              {i + 1} of {STOPS.length}
            </span>
            {!last && (
              <button type="button" className="min-h-11 px-2 text-sm font-semibold text-ink-soft" onClick={end}>
                Skip tour
              </button>
            )}
            <button type="button" className="btn-primary px-5 py-2" onClick={() => (last ? end() : setI(i + 1))}>
              {last ? "Got it!" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
