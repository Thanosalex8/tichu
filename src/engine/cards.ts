// Cards, notation and card points (playbook SKILL.md notation, R-02, R-25).

export type Suit = "j" | "s" | "p" | "t"; // Jade, Sword, Pagoda, Star
export type Special = "MJ" | "DOG" | "PHX" | "DRG";

export interface Card {
  /** 2..14 for normal cards (A = 14). MJ = 1, DRG = 15, DOG and PHX = 0 (PHX is wild). */
  rank: number;
  /** Suit, or null when unknown (drills may omit suits) or for special cards. */
  suit: Suit | null;
  special: Special | null;
}

export const SUITS: readonly Suit[] = ["j", "s", "p", "t"];
const RANK_CHARS = "23456789TJQKA"; // index + 2 = rank
const SPECIALS: Record<Special, number> = { MJ: 1, DOG: 0, PHX: 0, DRG: 15 };

export const RANK_MJ = 1;
export const RANK_A = 14;
export const RANK_DRG = 15;

export function isNormal(c: Card): boolean {
  return c.special === null;
}

export function rankChar(rank: number): string {
  const ch = RANK_CHARS[rank - 2];
  if (!ch) throw new Error(`Not a normal rank: ${rank}`);
  return ch;
}

export function parseRank(ch: string): number {
  const i = RANK_CHARS.indexOf(ch);
  if (i < 0) throw new Error(`Unknown rank: ${ch}`);
  return i + 2;
}

export function parseCard(token: string): Card {
  if (token in SPECIALS) {
    const special = token as Special;
    return { rank: SPECIALS[special], suit: null, special };
  }
  const m = /^([2-9TJQKA])([jspt])?$/.exec(token);
  if (!m) throw new Error(`Unknown card: "${token}"`);
  return { rank: parseRank(m[1]), suit: (m[2] as Suit | undefined) ?? null, special: null };
}

/** Parses "DRG PHX A A K" or ["DRG", "PHX", ...]. */
export function parseHand(input: string | readonly string[]): Card[] {
  const tokens = typeof input === "string" ? input.trim().split(/\s+/).filter(Boolean) : input;
  return tokens.map(parseCard);
}

export function formatCard(c: Card): string {
  if (c.special) return c.special;
  return rankChar(c.rank) + (c.suit ?? "");
}

export function formatCards(cards: readonly Card[]): string[] {
  return cards.map(formatCard);
}

/** The full 56-card deck (R-02). */
export function fullDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) deck.push({ rank, suit, special: null });
  }
  for (const special of Object.keys(SPECIALS) as Special[]) {
    deck.push({ rank: SPECIALS[special], suit: null, special });
  }
  return deck;
}

/** Card points (R-25): 5 = 5, T and K = 10, DRG = +25, PHX = -25. */
export function cardPoints(c: Card): number {
  if (c.special === "DRG") return 25;
  if (c.special === "PHX") return -25;
  if (c.special) return 0;
  if (c.rank === 5) return 5;
  if (c.rank === 10 || c.rank === 13) return 10;
  return 0;
}

export function sumPoints(cards: readonly Card[]): number {
  return cards.reduce((s, c) => s + cardPoints(c), 0);
}
