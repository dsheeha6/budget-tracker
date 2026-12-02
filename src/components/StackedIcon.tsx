// A category's icon. When it has sub categories, a small badge sits on the
// bottom-right corner (like a notification dot): the sub's emoji when there's
// one, or how many there are when there are more. It stays inside the icon's
// space, so names line up with every other row.
export default function StackedIcon({
  icon,
  color,
  behind = [],
}: {
  icon: string;
  color?: string;
  behind?: { icon: string; color?: string }[];
}) {
  return (
    <span className="relative block h-9 w-9 shrink-0" aria-hidden>
      <span
        className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-200 text-lg dark:bg-zinc-800"
        style={color ? { backgroundColor: `${color}26` } : undefined}
      >
        {icon}
      </span>
      {behind.length > 0 && (
        <span className="absolute -right-1 -bottom-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-ink bg-card px-0.5 text-[10px] leading-none font-bold">
          {behind.length === 1 ? behind[0].icon : behind.length}
        </span>
      )}
    </span>
  );
}

/** "1 sub category", "3 sub categories" */
export function subCountLabel(n: number): string {
  return `${n} sub ${n === 1 ? "category" : "categories"}`;
}
