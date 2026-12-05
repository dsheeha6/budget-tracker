"use client";

import { useState, useTransition } from "react";
import Logo from "@/components/Logo";
import Penny from "@/components/Penny";
import { finishSetup, skipSetup } from "@/app/welcome/actions";
import { PAY_FREQUENCIES, paychecksPerMonth } from "@/lib/income";
import { moneyShort, parseMoney } from "@/lib/money";
import { STARTERS, suggestBudget } from "@/lib/onboarding";
import type { PayFrequency } from "@/lib/types";

// The four setup steps after the welcome screen, in order.
const STEPS = ["pay", "cats", "budgets", "purchase"] as const;
type Step = "welcome" | (typeof STEPS)[number];

export default function Onboarding() {
  const [step, setStep] = useState<Step>("welcome");
  const [pay, setPay] = useState("");
  const [frequency, setFrequency] = useState<PayFrequency>("biweekly");
  const [picked, setPicked] = useState<string[]>(STARTERS.filter((s) => s.picked).map((s) => s.name));
  const [budgets, setBudgets] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [purchaseCat, setPurchaseCat] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const payAmount = pay.trim() === "" ? null : parseMoney(pay);
  const payValid = payAmount === null || (!Number.isNaN(payAmount) && payAmount >= 0);
  const monthly = payAmount && payValid ? payAmount * paychecksPerMonth(frequency) : null;
  const chosen = STARTERS.filter((s) => picked.includes(s.name));
  const budgetOf = (name: string) => {
    const typed = budgets[name];
    if (typed !== undefined) return typed;
    return String(suggestBudget(STARTERS.find((s) => s.name === name)!.share, monthly));
  };
  const planned = chosen.reduce((sum, s) => sum + (parseMoney(budgetOf(s.name)) || 0), 0);

  const index = STEPS.indexOf(step as (typeof STEPS)[number]);
  const go = (to: Step) => {
    setError("");
    setStep(to);
    window.scrollTo(0, 0);
  };

  function finish(withPurchase: boolean) {
    const spent = parseMoney(amount);
    if (withPurchase && (Number.isNaN(spent) || spent <= 0)) return setError("How much was it?");
    if (withPurchase && !purchaseCat) return setError("Pick a category for it.");
    setError("");
    startTransition(async () => {
      const result = await finishSetup({
        payAmount: payValid ? payAmount : null,
        payFrequency: frequency,
        categories: chosen.map((s) => ({ name: s.name, icon: s.icon, color: s.color, budget: parseMoney(budgetOf(s.name)) || 0 })),
        purchase: withPurchase ? { amount: spent, merchant, category: purchaseCat } : null,
      });
      if (result?.error) setError(result.error);
    });
  }

  function skip() {
    startTransition(() => skipSetup());
  }

  if (step === "welcome") {
    return (
      <Screen>
        <div className="flex flex-1 flex-col items-center pt-6 text-center">
          <h1>
            <Logo size={56} />
          </h1>
          <p className="mt-2 font-note text-2xl text-ink-soft">your budget notebook</p>
          <Penny size={200} cap className="penny-bob mt-10" />
          <section className="card mt-8 w-full text-left">
            <h2 className="text-2xl">Hi, I&apos;m Penny!</h2>
            <p className="mt-2 text-ink-soft">
              I&apos;m your budget teacher. Four quick lessons: your paycheck, your categories, your budgets and your first
              purchase. Two minutes, tops. Fair warning: I get dramatic when you overspend.
            </p>
          </section>
        </div>
        <button type="button" className="btn-primary mt-6 w-full" onClick={() => go("pay")}>
          Let&apos;s go
        </button>
        <button type="button" className="mt-3 min-h-11 w-full text-sm font-semibold text-ink-soft" onClick={skip} disabled={pending}>
          {pending ? "One sec…" : "Skip setup, I'll do it myself"}
        </button>
      </Screen>
    );
  }

  return (
    <Screen>
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Back"
          className="flex h-11 w-11 items-center text-ink"
          onClick={() => go(index === 0 ? "welcome" : STEPS[index - 1])}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="flex items-center gap-2" aria-label={`Step ${index + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={`h-2.5 rounded-full border-2 border-ink ${i === index ? "w-6 bg-brand-blue" : i < index ? "w-2.5 bg-ink" : "w-2.5"}`}
            />
          ))}
        </div>
        {step === "purchase" ? (
          <button type="button" className="min-h-11 text-sm font-semibold text-ink-soft" onClick={() => finish(false)} disabled={pending}>
            Later
          </button>
        ) : (
          <button type="button" className="min-h-11 text-sm font-semibold text-ink-soft" onClick={skip} disabled={pending}>
            Skip
          </button>
        )}
      </div>

      {step === "pay" && (
        <>
          <PennySays>Lesson one: how much actually lands in your account each payday? After taxes. We don&apos;t count money that&apos;s already gone.</PennySays>
          <h1 className="mt-6 text-3xl">Your paycheck</h1>
          <section className="card mt-4 space-y-4">
            <div>
              <label htmlFor="pay" className="label">
                Take-home per paycheck
              </label>
              <div className="flex items-baseline gap-1 border-b-[2.5px] border-ink pb-1">
                <span className="text-3xl font-bold">$</span>
                <input
                  id="pay"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={pay}
                  onChange={(e) => setPay(e.target.value)}
                  className="w-full bg-transparent text-3xl font-bold outline-none placeholder:text-ink-faint"
                />
              </div>
            </div>
            <div>
              <p className="label">How often?</p>
              <div className="grid grid-cols-2 gap-2.5">
                {PAY_FREQUENCIES.map((f) => (
                  <Choice key={f.value} on={frequency === f.value} onClick={() => setFrequency(f.value)}>
                    {f.label}
                  </Choice>
                ))}
              </div>
            </div>
          </section>
          {monthly ? (
            <p className="mt-4 px-1 text-ink-soft">
              That&apos;s about <b className="text-ink">{moneyShort(monthly)} a month</b> to plan with.
            </p>
          ) : !payValid ? (
            <p className="mt-4 px-1 text-brand-red">That doesn&apos;t look like an amount.</p>
          ) : (
            <p className="mt-4 px-1 text-sm text-ink-soft">Rather not say? Leave it blank and I&apos;ll guess.</p>
          )}
          <Next disabled={!payValid} onClick={() => go("cats")} />
        </>
      )}

      {step === "cats" && (
        <>
          <PennySays>Where does your money go? Tap the ones that fit. Be honest, I&apos;ll find out anyway.</PennySays>
          <div className="mt-6 flex items-baseline justify-between">
            <h1 className="text-3xl">Pick categories</h1>
            <span className="text-sm font-semibold text-ink-soft">{picked.length} picked</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {STARTERS.map((s) => {
              const on = picked.includes(s.name);
              return (
                <Choice
                  key={s.name}
                  on={on}
                  tall
                  onClick={() => setPicked(on ? picked.filter((n) => n !== s.name) : [...picked, s.name])}
                >
                  <span className="text-2xl leading-none" aria-hidden>
                    {s.icon}
                  </span>
                  {s.name}
                </Choice>
              );
            })}
          </div>
          <p className="mt-4 px-1 text-sm text-ink-soft">You can add your own, rename or delete any of these later.</p>
          <Next disabled={picked.length === 0} onClick={() => go("budgets")} />
        </>
      )}

      {step === "budgets" && (
        <>
          <PennySays>
            {monthly
              ? "I penciled in a plan from your paycheck. Some of these are me being generous."
              : "No paycheck? Fine, I guessed. Change anything that looks off."}
          </PennySays>
          <h1 className="mt-6 text-3xl">Monthly budgets</h1>
          {monthly && (
            <section className="card mt-4" style={{ "--ink-fill": "var(--blue-tint)" } as React.CSSProperties}>
              <div className="flex justify-between text-sm font-semibold">
                <span>Planned {moneyShort(planned)}</span>
                <span className="text-ink-soft">of {moneyShort(monthly)} take-home</span>
              </div>
              <div className="mt-2 h-5 overflow-hidden rounded-full border-[2.5px] border-ink bg-card p-[2px]">
                <div
                  className={`h-full rounded-full ${planned > monthly ? "bg-brand-red" : "bg-brand-blue"}`}
                  style={{ width: `${Math.min(100, (planned / monthly) * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-sm">
                {planned > monthly
                  ? `${moneyShort(planned - monthly)} more than you make. Bold.`
                  : `${moneyShort(monthly - planned)} left for bills and goals`}
              </p>
            </section>
          )}
          <section className="card mt-4 py-1">
            {chosen.map((s, i) => (
              <div key={s.name} className={`flex min-h-12 items-center gap-3 ${i < chosen.length - 1 ? "border-b-[1.5px] border-dashed border-zinc-200" : ""}`}>
                <span className="w-7 text-center text-xl" aria-hidden>
                  {s.icon}
                </span>
                <label htmlFor={`b-${i}`} className="flex-1 font-semibold">
                  {s.name}
                </label>
                <div className="flex items-center rounded-xl border-2 border-ink/70 bg-paper px-2">
                  <span className="text-ink-soft">$</span>
                  <input
                    id={`b-${i}`}
                    inputMode="decimal"
                    value={budgetOf(s.name)}
                    onChange={(e) => setBudgets({ ...budgets, [s.name]: e.target.value })}
                    className="h-10 w-20 bg-transparent text-right font-semibold outline-none"
                  />
                </div>
              </div>
            ))}
          </section>
          <Next label="Looks good" onClick={() => go("purchase")} />
        </>
      )}

      {step === "purchase" && (
        <>
          <PennySays>Final exam! Log something you bought today. Even a coffee. Especially a coffee.</PennySays>
          <h1 className="mt-6 text-3xl">Your first purchase</h1>
          <section className="card mt-4 space-y-4">
            <div>
              <label htmlFor="amount" className="label">
                Amount
              </label>
              <div className="flex items-baseline gap-1 border-b-[2.5px] border-ink pb-1">
                <span className="text-3xl font-bold">$</span>
                <input
                  id="amount"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-transparent text-3xl font-bold outline-none placeholder:text-ink-faint"
                />
              </div>
            </div>
            <div>
              <label htmlFor="merchant" className="label">
                What was it?
              </label>
              <input id="merchant" className="input" placeholder="Oat latte" value={merchant} onChange={(e) => setMerchant(e.target.value)} />
            </div>
            <div>
              <p className="label">Category</p>
              <div className="flex flex-wrap gap-2.5">
                {chosen.map((s) => (
                  <Choice key={s.name} on={purchaseCat === s.name} onClick={() => setPurchaseCat(s.name)}>
                    <span aria-hidden>{s.icon}</span> {s.name}
                  </Choice>
                ))}
              </div>
            </div>
          </section>
          {error && <p className="mt-4 px-1 text-brand-red">{error}</p>}
          <div className="flex-1" />
          <button type="button" className="btn-primary mt-6 w-full" disabled={pending} onClick={() => finish(true)}>
            {pending ? "Saving…" : "Add it and finish"}
          </button>
          <button type="button" className="mt-3 min-h-11 w-full text-sm font-semibold text-ink-soft" disabled={pending} onClick={() => finish(false)}>
            I haven&apos;t bought anything yet
          </button>
        </>
      )}

      {step !== "purchase" && error && <p className="mt-4 px-1 text-brand-red">{error}</p>}
    </Screen>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      {children}
    </main>
  );
}

/** Teacher Penny with a speech bubble in her marker voice. */
function PennySays({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-4 flex items-end gap-3">
      <Penny size={76} mood="teaching" cap />
      <div className="card flex-1 px-3.5 py-3" style={{ "--ink-radius": "16px", "--ink-shadow": "3px" } as React.CSSProperties}>
        <p className="font-note text-2xl leading-tight">{children}</p>
      </div>
    </div>
  );
}

/** A tappable inked tile: blue fill when picked. */
function Choice({ on, tall, onClick, children }: { on: boolean; tall?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`btn gap-1.5 text-[15px] ${tall ? "min-h-20 flex-col px-1 text-sm" : "min-h-11 px-3.5 py-2"} ${on ? "text-on-accent" : "text-ink"}`}
      style={{ "--ink-fill": on ? "var(--blue)" : "var(--card)", "--ink-radius": "12px" } as React.CSSProperties}
    >
      {children}
    </button>
  );
}

function Next({ label = "Next", disabled, onClick }: { label?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <>
      <div className="min-h-6 flex-1" />
      <button type="button" className="btn-primary mt-6 w-full" disabled={disabled} onClick={onClick}>
        {label}
      </button>
    </>
  );
}
