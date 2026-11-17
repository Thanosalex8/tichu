// Legal moves: lead / follow, out-of-turn bombs, DOG and the Mah Jong wish (R-05, R-06, R-14, R-20, R-21).
import { type Card, formatCard } from "./cards";
import { beats, type Combo, identify, isPhoenixSingle, phoenixOver } from "./combos";

export type Move = Combo | { type: "pass" };

/**
 * House rule for R-20 when the wished rank is only available inside a bomb.
 * "must" = official Fata Morgana rule (you must play the bomb), the app default.
 */
export type WishBombRule = "must" | "optional";

export interface LegalOptions {
  /** Active Mah Jong wish (2..14), or null/undefined when there is none or it was fulfilled. */
  wish?: number | null;
  wishBombRule?: WishBombRule;
}

export interface IndexedCombo {
  /** Bit i set when hand[i] is used. */
  mask: number;
  combo: Combo;
}

const MAX_HAND = 14;

/** Every combination (with every interpretation) of every subset of the hand, by card index. */
export function combosByMask(hand: readonly Card[]): IndexedCombo[] {
  if (hand.length > MAX_HAND) throw new Error(`Hand too large: ${hand.length}`);
  const out: IndexedCombo[] = [];
  const total = 1 << hand.length;
  for (let mask = 1; mask < total; mask++) {
    const cards: Card[] = [];
    for (let i = 0; i < hand.length; i++) if (mask & (1 << i)) cards.push(hand[i]);
    for (const combo of identify(cards)) out.push({ mask, combo });
  }
  return out;
}

function moveKey(c: Combo): string {
  const cards = c.cards.map(formatCard).sort().join(" ");
  return `${c.type}|${c.rank}|${c.length}|${c.phoenixAs ?? ""}|${cards}`;
}

/** Distinct playable combinations of a hand (identical cards without suits collapse into one). */
export function allCombos(hand: readonly Card[]): Combo[] {
  const seen = new Set<string>();
  const out: Combo[] = [];
  for (const { combo } of combosByMask(hand)) {
    const k = moveKey(combo);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(combo);
    }
  }
  return out;
}

/** A combination fulfils the wish only with a real card of that rank; the PHX never does (R-20). */
export function fulfilsWish(combo: Combo, wish: number): boolean {
  return combo.cards.some((c) => c.special === null && c.rank === wish);
}

/**
 * Legal moves for the player whose turn it is.
 * `current` is the combination on the table, or null when the player leads.
 */
export function legalMoves(
  hand: readonly Card[],
  current: Combo | null,
  opts: LegalOptions = {},
): Move[] {
  const wish = opts.wish ?? null;
  const bombRule = opts.wishBombRule ?? "must";
  const combos = allCombos(hand);

  if (current === null) {
    // Lead: any combination (R-05). With an active wish you must lead a combination containing it.
    if (wish !== null) {
      const fulfilling = combos.filter((c) => fulfilsWish(c, wish));
      if (fulfilling.length > 0) return fulfilling;
    }
    return combos;
  }

  const candidates: Combo[] = [];
  for (const c of combos) {
    if (c.type === "dog") continue; // the DOG is only a lead (R-21)
    const play = isPhoenixSingle(c) && current.type === "single" ? phoenixOver(c, current) : c;
    if (beats(play, current)) candidates.push(play);
  }

  if (wish !== null) {
    const fulfilling = candidates.filter((c) => fulfilsWish(c, wish));
    const forcing =
      bombRule === "must" ? fulfilling : fulfilling.filter((c) => c.type !== "bomb");
    // Forced: no pass, and only combinations that fulfil the wish.
    if (forcing.length > 0) return fulfilling;
  }
  return [...candidates, { type: "pass" }];
}

/** Bombs that may be played out of turn on the current trick (R-14). Never on the DOG. */
export function bombsOutOfTurn(hand: readonly Card[], current: Combo | null): Combo[] {
  if (current === null || current.type === "dog") return [];
  return allCombos(hand).filter((c) => c.type === "bomb" && beats(c, current));
}

/**
 * Who leads after a DOG (R-21): the partner, or if the partner is out, the next active
 * player after the partner. Seats 0..3, partners are seat and seat + 2.
 * Convention for the whole engine: play passes from seat s to seat (s + 1) % 4.
 */
export function dogLeadTarget(seat: number, outSeats: readonly number[]): number {
  const partner = (seat + 2) % 4;
  for (let k = 0; k < 4; k++) {
    const s = (partner + k) % 4;
    if (!outSeats.includes(s)) return s;
  }
  return seat;
}
