// Combination recognition and comparison (R-10..R-14, R-20..R-23).
import { type Card, formatCard, RANK_DRG } from "./cards";

export type ComboType =
  | "single"
  | "pair"
  | "triple"
  | "stairs"
  | "fullhouse"
  | "straight"
  | "bomb"
  | "dog";

export interface Combo {
  type: ComboType;
  cards: Card[];
  /**
   * Comparison value. Straight / stairs: top rank. Full house: rank of the triple (R-12).
   * Single PHX: 1.5 when led, previous single + 0.5 when following (R-22). DRG single: 15.
   * Bomb: top rank (four of a kind rank, or straight flush top).
   */
  rank: number;
  /** Number of cards; straights and stairs only compare at equal length (R-13). */
  length: number;
  bombKind?: "four" | "straightflush";
  /** Rank the Phoenix stands for when used as a wild card inside a combination. */
  phoenixAs?: number;
}

export const PHOENIX_LEAD_RANK = 1.5;

export function isPhoenixSingle(c: Combo): boolean {
  return c.type === "single" && c.cards.length === 1 && c.cards[0].special === "PHX";
}

/** Bomb made of these exact cards, if any (R-14). Specials can never be in a bomb. */
export function bombOf(cards: readonly Card[]): Combo | null {
  if (cards.some((c) => c.special !== null)) return null;
  const n = cards.length;
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  if (n === 4 && ranks.every((r) => r === ranks[0])) {
    return { type: "bomb", bombKind: "four", cards: [...cards], rank: ranks[0], length: 4 };
  }
  if (n >= 5) {
    const suit = cards[0].suit;
    if (suit === null || cards.some((c) => c.suit !== suit)) return null;
    if (!isRun(ranks)) return null;
    return {
      type: "bomb",
      bombKind: "straightflush",
      cards: [...cards],
      rank: ranks[n - 1],
      length: n,
    };
  }
  return null;
}

function isRun(sortedRanks: readonly number[]): boolean {
  for (let i = 1; i < sortedRanks.length; i++) {
    if (sortedRanks[i] !== sortedRanks[i - 1] + 1) return false;
  }
  return true;
}

/** Non-bomb shapes for a list of ranks (the Phoenix already replaced by `phoenixAs`). */
function shapes(ranks: number[], cards: Card[], phoenixAs: number | undefined): Combo[] {
  const n = ranks.length;
  const sorted = [...ranks].sort((a, b) => a - b);
  const counts = new Map<number, number>();
  for (const r of sorted) counts.set(r, (counts.get(r) ?? 0) + 1);
  const hasMJ = sorted[0] === 1;
  const out: Combo[] = [];
  const make = (type: ComboType, rank: number): Combo => ({
    type,
    cards: [...cards],
    rank,
    length: n,
    ...(phoenixAs !== undefined ? { phoenixAs } : {}),
  });

  // The MJ (rank 1) only appears alone or in a straight (R-13, R-20).
  if (!hasMJ) {
    if (n === 2 && counts.size === 1) out.push(make("pair", sorted[0]));
    if (n === 3 && counts.size === 1) out.push(make("triple", sorted[0]));
    if (n === 5 && counts.size === 2) {
      const [a, b] = [...counts.entries()];
      const triple = a[1] === 3 ? a : b[1] === 3 ? b : null;
      if (triple) out.push(make("fullhouse", triple[0]));
    }
    if (n >= 4 && n % 2 === 0 && [...counts.values()].every((v) => v === 2)) {
      const distinct = [...counts.keys()].sort((x, y) => x - y);
      if (isRun(distinct)) out.push(make("stairs", distinct[distinct.length - 1]));
    }
  }
  if (n >= 5 && counts.size === n && isRun(sorted)) out.push(make("straight", sorted[n - 1]));
  return out;
}

function comboKey(c: Combo): string {
  const cards = c.cards.map(formatCard).sort().join(" ");
  return `${c.type}|${c.rank}|${c.length}|${c.phoenixAs ?? ""}|${cards}`;
}

/** Every way these exact cards can be played as one combination. */
export function identify(cards: readonly Card[]): Combo[] {
  const n = cards.length;
  if (n === 0) return [];
  const list = [...cards];
  if (n === 1) {
    const c = list[0];
    if (c.special === "DOG") return [{ type: "dog", cards: list, rank: 0, length: 1 }];
    if (c.special === "PHX") {
      return [{ type: "single", cards: list, rank: PHOENIX_LEAD_RANK, length: 1 }];
    }
    return [{ type: "single", cards: list, rank: c.rank, length: 1 }];
  }
  // DOG (R-21) and DRG (R-23) are only ever played alone.
  if (list.some((c) => c.special === "DOG" || c.special === "DRG")) return [];

  const phoenixes = list.filter((c) => c.special === "PHX");
  const rest = list.filter((c) => c.special !== "PHX");
  const out: Combo[] = [];
  if (phoenixes.length === 0) {
    const bomb = bombOf(rest);
    if (bomb) out.push(bomb);
    out.push(...shapes(rest.map((c) => c.rank), list, undefined));
  } else if (phoenixes.length === 1) {
    // The Phoenix is wild in every non-bomb combination and never stands for the MJ (R-22).
    for (let r = 2; r <= 14; r++) out.push(...shapes([...rest.map((c) => c.rank), r], list, r));
  }
  const seen = new Set<string>();
  return out.filter((c) => {
    const k = comboKey(c);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Compares two bombs: > 0 when `a` is stronger (R-14). */
export function compareBombs(a: Combo, b: Combo): number {
  const aSF = a.bombKind === "straightflush";
  const bSF = b.bombKind === "straightflush";
  if (aSF !== bSF) return aSF ? 1 : -1;
  if (aSF && a.length !== b.length) return a.length - b.length;
  return a.rank - b.rank;
}

/**
 * Whether `play` beats the combination currently on the table.
 * For a single Phoenix pass it with its following value (current + 0.5); see `phoenixOver`.
 */
export function beats(play: Combo, current: Combo): boolean {
  if (current.type === "dog" || play.type === "dog") return false; // R-21: the DOG is never beaten
  if (play.type === "bomb") return current.type !== "bomb" || compareBombs(play, current) > 0;
  if (current.type === "bomb") return false;
  if (play.type !== current.type || play.length !== current.length) return false;
  if (isPhoenixSingle(play)) return current.rank < RANK_DRG; // R-22: never over the DRG
  return play.rank > current.rank;
}

/** The single Phoenix as played over `current`: half a rank higher (R-22). */
export function phoenixOver(phoenix: Combo, current: Combo): Combo {
  return { ...phoenix, rank: current.rank + 0.5 };
}
