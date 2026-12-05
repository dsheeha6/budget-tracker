// Penny, the piggy-bank mascot. Rubber-hose style; keeps her own ink colors so
// she reads the same on light and dark paper.
//   happy    waving (the default)
//   worried  a purchase would bust a budget
//   teaching hand on hip, pointer stick up (onboarding and tips)
//   angry    you went over (the tour's demo of what's coming)
// `cap` adds her graduation cap, worn while she's teaching you the app.
const INK = "#2A2521";
const BODY = "#DDAA3B";

export type PennyMood = "happy" | "worried" | "teaching" | "angry";

const LABELS: Record<PennyMood, string> = {
  happy: "Penny the pig",
  worried: "Penny looking worried",
  teaching: "Penny holding a pointer",
  angry: "Penny looking angry",
};

export default function Penny({
  mood = "happy",
  size = 88,
  cap = false,
  className = "",
}: {
  mood?: PennyMood;
  size?: number;
  cap?: boolean;
  className?: string;
}) {
  const worried = mood === "worried";
  const angry = mood === "angry";
  const eyeY = worried || angry ? 128 : 124;
  return (
    <svg
      viewBox="0 0 300 300"
      width={size}
      height={size}
      fill="none"
      overflow="visible"
      className={`penny-sticker shrink-0 ${className}`}
      role="img"
      aria-label={cap ? `${LABELS[mood]} in a graduation cap` : LABELS[mood]}
    >
      <g stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M112 228c-4 22-14 34-30 36" />
        <path d="M188 230c6 20 16 30 32 32" />
        <path d="M66 268c6-8 22-10 32-4 4 6-2 10-12 10H70c-6 0-7-3-4-6z" fill={INK} />
        <path d="M206 266c6-8 22-10 32-4 4 6-2 10-12 10h-16c-6 0-7-3-4-6z" fill={INK} />
        <path d="M150 70c58-2 102 34 104 84 2 52-44 84-104 84S44 206 46 152c2-48 46-80 104-82z" fill={BODY} />
        <path d="M84 96 72 56c14 0 30 8 38 24" fill={BODY} />
        <path d="M214 94l14-38c-16 0-30 8-38 22" fill={BODY} />
        <path d="M128 84c8-3 34-3 44 0" />
        <path d="M120 160c-2-14 8-26 30-26s32 12 30 26c-2 14-14 20-30 20s-28-6-30-20z" fill="#F1D3CB" />
        <path d="M140 150v12M160 150v12" />
        <path d="M252 186c18 4 26 16 18 26-6 6-14 0-8-6" />
        {worried && (
          <>
            <path d="M132 200c10-8 26-8 36 0" />
            <path d="M104 102l24 8M196 102l-24 8" />
            <path d="M54 150c-24-8-30-30-18-46" />
            <circle cx="40" cy="96" r="13" fill="#FFFFFF" />
            <path d="M246 150c24-8 30-30 18-46" />
            <circle cx="260" cy="96" r="13" fill="#FFFFFF" />
            <path d="M234 84c4-10 10-14 16-10-2 8-8 12-16 10z" fill="#8BA7CF" />
          </>
        )}
        {angry && (
          <>
            <path d="M132 204c10-10 26-10 36 0" />
            <path d="M98 98l32 14M202 98l-32 14" strokeWidth={7} />
            <path d="M54 160c-16 6-22 18-18 30" />
            <circle cx="38" cy="194" r="13" fill="#FFFFFF" />
            <path d="M246 160c16 6 22 18 18 30" />
            <circle cx="262" cy="194" r="13" fill="#FFFFFF" />
            <path
              d="M40 70c-10-8-6-20 4-20M28 92c-10-6-8-18 2-18M260 70c10-8 6-20-4-20M272 92c10-6 8-18-2-18"
              strokeWidth={4}
            />
          </>
        )}
        {mood === "happy" && (
          <>
            <path d="M128 194c12 12 32 12 44 0" />
            <path d="M54 160c-26 2-40-14-36-34" />
            <circle cx="18" cy="118" r="13" fill="#FFFFFF" />
            <path d="M246 156c22-4 32-22 28-42" />
            <circle cx="276" cy="104" r="13" fill="#FFFFFF" />
          </>
        )}
        {mood === "teaching" && (
          <>
            <path d="M128 194c12 12 32 12 44 0" />
            <path d="M54 160c-16 4-22 16-14 26" />
            <circle cx="44" cy="190" r="12" fill="#FFFFFF" />
            <path d="M246 158c14-2 22-10 24-22" />
            <path d="M262 150 312 40" strokeWidth={9} />
            <path d="M262 150 312 40" stroke="#C99A5B" strokeWidth={4} />
            <circle cx="312" cy="40" r="7" fill="#C2553F" />
            <circle cx="268" cy="134" r="13" fill="#FFFFFF" />
          </>
        )}
        {cap && (
          <>
            <path d="M114 50v20c22 8 50 8 72 0V50" fill={INK} />
            <path d="M150 18l70 26-70 24-70-24z" fill={INK} />
            <path d="M150 43c24 2 42 8 52 14v34" />
            <path d="M196 90h12l2 22h-16z" fill={BODY} />
          </>
        )}
      </g>
      <ellipse cx="118" cy={eyeY} rx="9" ry={worried ? 12 : angry ? 11 : 13} fill={INK} />
      <ellipse cx="182" cy={eyeY} rx="9" ry={worried ? 12 : angry ? 11 : 13} fill={INK} />
      {!angry && (
        <>
          <path d={worried ? "M115 121l7-4v9z" : "M115 116l7-4v10z"} fill="#FFFFFF" />
          <path d={worried ? "M179 121l7-4v9z" : "M179 116l7-4v10z"} fill="#FFFFFF" />
        </>
      )}
      {(mood === "happy" || mood === "teaching") && (
        <path d="M88 150c6 4 6 10 0 12M212 150c-6 4-6 10 0 12" stroke="#C2553F" strokeWidth={4} strokeLinecap="round" />
      )}
      {angry && (
        <path d="M80 148c10 2 16 10 12 18M220 148c-10 2-16 10-12 18" stroke="#C2553F" strokeWidth={6} strokeLinecap="round" />
      )}
    </svg>
  );
}
