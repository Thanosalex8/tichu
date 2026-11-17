// A playing card drawn with SVG/CSS (CLAUDE.md: no images). Accepts playbook notation: "Kj", "T", "DRG".

type Size = "sm" | "md";

const SUIT_COLOR: Record<string, string> = {
  j: "#1f8a5b", // Jade
  s: "#2f3a4a", // Sword
  p: "#2563a8", // Pagoda
  t: "#c0392b", // Star
};

const SPECIAL: Record<string, { label: string; short: string; bg: string; fg: string }> = {
  MJ: { label: "Mah Jong", short: "1", bg: "#e6f4f1", fg: "#0f766e" },
  DOG: { label: "Dog", short: "DOG", bg: "#f3ece4", fg: "#7c4a1e" },
  PHX: { label: "Phoenix", short: "PHX", bg: "#fdecdc", fg: "#c2410c" },
  DRG: { label: "Dragon", short: "DRG", bg: "#fbe4e4", fg: "#b91c1c" },
};

function SuitIcon({ suit, size }: { suit: string; size: number }) {
  const color = SUIT_COLOR[suit];
  const common = { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  switch (suit) {
    case "j": // jade disc
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" fill={color} />
          <circle cx="12" cy="12" r="3.5" fill="white" />
        </svg>
      );
    case "s": // sword
      return (
        <svg {...common}>
          <path d="M12 2 L14 14 L10 14 Z" fill={color} />
          <rect x="7" y="14" width="10" height="2" fill={color} />
          <rect x="11" y="16" width="2" height="6" fill={color} />
        </svg>
      );
    case "p": // pagoda
      return (
        <svg {...common}>
          <path d="M12 2 L20 8 H4 Z" fill={color} />
          <rect x="7" y="8" width="10" height="5" fill={color} />
          <path d="M3 13 H21 L18 16 H6 Z" fill={color} />
          <rect x="8" y="16" width="8" height="6" fill={color} />
        </svg>
      );
    case "t": // star
      return (
        <svg {...common}>
          <path
            d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z"
            fill={color}
          />
        </svg>
      );
    default:
      return null;
  }
}

const SIZES: Record<Size, string> = {
  sm: "h-12 w-9 text-sm",
  md: "h-16 w-11 text-base sm:h-20 sm:w-14 sm:text-lg",
};

export function PlayingCard({
  card,
  size = "md",
  selected = false,
  dimmed = false,
  onClick,
  title,
}: {
  card: string;
  size?: Size;
  selected?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const special = SPECIAL[card];
  const rank = special ? special.short : card[0] === "T" ? "10" : card[0];
  const suit = special ? "" : (card[1] ?? "");
  const fg = special ? special.fg : (SUIT_COLOR[suit] ?? "#1c1b19");
  const bg = special ? special.bg : "#ffffff";
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      title={title ?? special?.label ?? card}
      aria-label={special?.label ?? card}
      aria-pressed={onClick ? selected : undefined}
      className={[
        "relative flex shrink-0 select-none flex-col items-center justify-center rounded-lg border font-bold shadow-sm transition",
        SIZES[size],
        selected ? "-translate-y-2 border-accent ring-2 ring-accent" : "border-[#d8d3c8]",
        dimmed ? "opacity-40" : "",
        onClick ? "cursor-pointer hover:-translate-y-1" : "",
      ].join(" ")}
      style={{ background: bg, color: fg }}
    >
      <span className={special && rank.length > 1 ? "text-[0.65em] tracking-tight" : ""}>{rank}</span>
      {suit && <SuitIcon suit={suit} size={size === "sm" ? 12 : 16} />}
    </Tag>
  );
}

export function CardRow({ cards, size = "md" }: { cards: string[]; size?: Size }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {cards.map((c, i) => (
        <PlayingCard key={`${c}-${i}`} card={c} size={size} />
      ))}
    </div>
  );
}
