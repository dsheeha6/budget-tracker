"use client";

import type { Category, CategoryGroup } from "@/lib/types";

// Grid of big category buttons; one tap picks. Categories in folders are
// listed under the folder's name.
export default function CategoryPicker({
  categories,
  groups = [],
  value,
  onChange,
}: {
  categories: Category[];
  groups?: CategoryGroup[];
  value: string;
  onChange: (id: string) => void;
}) {
  const groupIds = new Set(groups.map((g) => g.id));
  // A sub category shows in its main category's folder.
  const folderOf = (c: Category) =>
    c.parent_id ? (categories.find((m) => m.id === c.parent_id)?.group_id ?? null) : c.group_id;
  const loose = categories.filter((c) => {
    const folder = folderOf(c);
    return !folder || !groupIds.has(folder);
  });
  const sections = [
    { key: "loose", title: null as string | null, items: loose },
    ...groups.map((g) => ({
      key: g.id,
      title: `${g.icon} ${g.name}`,
      items: categories.filter((c) => folderOf(c) === g.id),
    })),
  ].filter((s) => s.items.length > 0);

  return (
    <div className="space-y-3">
      {sections.map((section) => (
        <div key={section.key}>
          {section.title && <div className="mb-1.5 px-1 font-hand text-sm font-bold text-ink-soft">{section.title}</div>}
          <div className="grid grid-cols-3 gap-2.5">
            {section.items.map((c) => {
              const selected = c.id === value;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChange(c.id)}
                  aria-pressed={selected}
                  // Inked tile; the picked one is pressed into its shadow and filled blue.
                  className={`no-callout ink flex min-h-[4.75rem] flex-col items-center justify-center gap-1 px-1 py-2 text-sm ${
                    selected ? "translate-x-[2px] translate-y-[2px] text-on-accent" : "text-ink active:translate-x-[2px] active:translate-y-[2px]"
                  }`}
                  style={
                    {
                      "--ink-radius": "16px",
                      "--ink-width": selected ? "2.5px" : "2px",
                      "--ink-shadow": selected ? "0px" : "2px",
                      "--ink-fill": selected ? "var(--blue)" : "var(--card)",
                    } as React.CSSProperties
                  }
                >
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full text-xl"
                    style={{ backgroundColor: selected ? "var(--card)" : `${c.color}26` }}
                  >
                    {c.icon}
                  </span>
                  <span className="line-clamp-1 font-hand font-bold">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
