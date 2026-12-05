import Penny from "@/components/Penny";

// Shown the moment you tap a tab or link, while the next screen loads from
// the server. Rough shapes of a page (a header, a big card, a list) so the
// switch feels instant instead of the old screen just sitting there.
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="penny-bob">
          <Penny size={44} />
        </div>
        <p className="font-note text-2xl text-ink-soft">Flipping pages…</p>
      </div>
      <div className="card space-y-3">
        <div className="skeleton h-4 w-1/3" />
        <div className="skeleton h-9 w-1/2" />
        <div className="skeleton h-4 w-full" />
      </div>
      <div className="card space-y-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="skeleton h-10 w-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
