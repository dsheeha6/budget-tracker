"use client";

import { useState } from "react";
import { REPEAT_PRESETS } from "@/lib/recurring";
import type { RepeatUnit } from "@/lib/types";

// "Repeats" menu for a purchase: none, a preset, or every N weeks/months/years,
// plus an optional end date. Posts `repeat` (+ `every`/`unit` for custom) and `end_date`.
export default function RepeatFields({
  initial = "none",
  every = 1,
  unit = "month",
  endDate,
  allowNone = true,
  showEnd = true,
}: {
  initial?: string;
  every?: number;
  unit?: RepeatUnit;
  endDate?: string | null;
  allowNone?: boolean;
  showEnd?: boolean;
}) {
  const [repeat, setRepeat] = useState(initial);

  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="repeat">Repeats</label>
        <select
          id="repeat"
          name="repeat"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          className="input"
        >
          {allowNone && <option value="none">Doesn&apos;t repeat</option>}
          {REPEAT_PRESETS.map((p) => (
            <option key={p.key} value={p.key}>{p.label}</option>
          ))}
          <option value="custom">Custom…</option>
        </select>
      </div>

      {repeat === "custom" && (
        <div className="flex items-center gap-2">
          <span className="text-ink-soft">Every</span>
          <input
            name="every"
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            required
            defaultValue={every}
            aria-label="How many"
            className="input w-20 text-center"
          />
          <select name="unit" defaultValue={unit} aria-label="Weeks, months or years" className="input flex-1">
            <option value="week">weeks</option>
            <option value="month">months</option>
            <option value="year">years</option>
          </select>
        </div>
      )}

      {showEnd && repeat !== "none" && (
        <div>
          <label className="label" htmlFor="end_date">Ends</label>
          <input id="end_date" name="end_date" type="date" defaultValue={endDate ?? ""} className="input" />
          <p className="mt-1 text-xs text-ink-soft">Optional. Leave blank to keep it going.</p>
        </div>
      )}
    </div>
  );
}
