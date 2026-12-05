"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Penny from "@/components/Penny";
import { money } from "@/lib/money";

// The little show after money moves on a goal: coins drop into the bank (Penny)
// when you add, and pop back out when you take some out. About 1.8 seconds;
// tap anywhere to skip. With reduce motion on, it's just Penny and the line.
const COINS = [
  { x: -34, delay: 0 },
  { x: 6, delay: 140 },
  { x: 40, delay: 280 },
];

export default function CoinBurst({ kind, amount, onDone }: { kind: "in" | "out"; amount: number; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1800);
    return () => clearTimeout(t);
  }, [onDone]);

  const into = kind === "in";
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[rgba(27,25,22,.45)] animate-fade-in"
      onClick={onDone}
    >
      <div className="relative h-40 w-40">
        <div className={into ? "coin-gulp" : "coin-shake"}>
          <Penny size={160} mood={into ? "happy" : "worried"} />
        </div>
        {COINS.map((c, i) => (
          <span
            key={i}
            className={`coin ${into ? "coin-in" : "coin-out"}`}
            style={{ "--coin-x": `${c.x}px`, animationDelay: `${c.delay}ms` } as React.CSSProperties}
          >
            $
          </span>
        ))}
      </div>
      <p className="card mt-4 animate-pop-up px-5 py-2 font-note text-2xl">
        {into ? `+${money(amount)}. Into the bank!` : `−${money(amount)}. I'll miss it.`}
      </p>
    </div>,
    document.body,
  );
}
