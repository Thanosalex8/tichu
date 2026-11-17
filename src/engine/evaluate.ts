// Hand evaluation: S, C, W, M (HE-01..HE-09) and Grand Tichu power points P (GT-01).
import { type Card, formatCard, RANK_A } from "./cards";
import { type Combo } from "./combos";
import { combosByMask, type IndexedCombo } from "./legal";

export interface EvalContext {
  /** Cards already played this round (for HE-03 "DRG played" and the K rule). Empty for calls. */
  played?: readonly Card[];
  /**
   * Count HE-08 long sets as 0.5 control. Playbook v1.1: only during play, never for call
   * decisions (TC-*), so the default is false.
   */
  includeLongSets?: boolean;
}

export interface EvaluatedSet {
  cards: string[];
  type: Combo["type"];
  rank: number;
  phoenixAs?: number;
  /** Control value from HE-03 (and HE-08 when enabled). */
  control: number;
}

export interface HandEvaluation {
  /** Sets in the chosen grouping (HE-02, HE-09). */
  S: number;
  /** Total control value (HE-03). */
  C: number;
  /** Sets with control value > 0 (HE-04). */
  controlSets: number;
  /** Weak sets before the MJ correction: S - controlSets (HE-04). */
  Wraw: number;
  /** Weak sets after HE-07 (MJ first lead). This is the W used in M. */
  W: number;
  /** M = C - (W - 1) (HE-05). */
  M: number;
  /** HE-07 applied: the MJ (or a weak set containing it) is the first lead. */
  mjFirstLead: boolean;
  groups: EvaluatedSet[];
}

interface ControlContext {
  dragonGone: boolean; // DRG in hand or played
  kingsOnTop: boolean; // DRG, PHX and all four A in hand or played (HE-03 K row, CC-03)
  includeLongSets: boolean;
}

function buildContext(hand: readonly Card[], ctx: EvalContext): ControlContext {
  const seen = [...hand, ...(ctx.played ?? [])];
  const has = (s: Card["special"]) => seen.some((c) => c.special === s);
  const aces = seen.filter((c) => c.special === null && c.rank === RANK_A).length;
  return {
    dragonGone: has("DRG"),
    kingsOnTop: has("DRG") && has("PHX") && aces >= 4,
    includeLongSets: ctx.includeLongSets ?? false,
  };
}

/** Control value of one set (HE-03; HE-08 only when enabled). Values never stack: the highest applies. */
export function controlValue(combo: Combo, ctx: ControlContext): number {
  const c0 = combo.cards[0];
  let v = 0;
  switch (combo.type) {
    case "bomb":
      v = 1;
      break;
    case "single":
      if (c0.special === "DRG") v = 1;
      else if (c0.special === "PHX") v = 0.5;
      else if (c0.special === null && c0.rank === RANK_A) v = ctx.dragonGone ? 1 : 0.5;
      else if (c0.special === null && c0.rank === 13) v = ctx.kingsOnTop ? 1 : 0;
      break;
    case "pair":
      if (combo.rank === RANK_A) v = 0.5;
      break;
    case "triple":
      if (combo.rank >= 12) v = 0.5;
      break;
    case "straight":
      if (combo.length >= 7 || combo.rank === RANK_A) v = 0.5;
      if (ctx.includeLongSets && combo.length >= 6 && combo.rank >= 10) v = Math.max(v, 0.5);
      break;
    case "stairs":
      if (ctx.includeLongSets && combo.length >= 6 && combo.rank >= 9) v = 0.5;
      break;
    default:
      break;
  }
  return v;
}

const hasMJ = (combo: Combo) => combo.cards.some((c) => c.special === "MJ");

/**
 * Per-set contribution so that M = 1 + sum(contribution), since
 * M = C - (W - 1) = C - S + controlSets + mjAdjust + 1.
 */
function contribution(control: number, combo: Combo): number {
  const isControl = control > 0;
  // HE-07: a weak set containing the MJ is the first lead, so it does not count as weak.
  const mjAdjust = !isControl && hasMJ(combo) ? 1 : 0;
  return control + (isControl ? 1 : 0) - 1 + mjAdjust;
}

interface Score {
  f: number; // sum of contributions
  S: number;
  C: number;
}

/** HE-09 ordering: highest M; ties -> fewest sets (S); then highest C (app convention for determinism). */
function better(a: Score, b: Score): boolean {
  if (a.f !== b.f) return a.f > b.f;
  if (a.S !== b.S) return a.S < b.S;
  return a.C > b.C;
}

const lowestIndex = (mask: number) => 31 - Math.clz32(mask & -mask);

/** All maximal sets of disjoint bombs (HE-02 step 1: bombs are taken out first). */
function bombSelections(bombs: IndexedCombo[]): IndexedCombo[][] {
  const out: IndexedCombo[][] = [];
  const rec = (start: number, used: number, chosen: IndexedCombo[]) => {
    let extended = false;
    for (let i = start; i < bombs.length; i++) {
      if ((bombs[i].mask & used) === 0) {
        extended = true;
        rec(i + 1, used | bombs[i].mask, [...chosen, bombs[i]]);
      }
    }
    // Keep only maximal selections: no remaining bomb fits.
    if (!extended && bombs.every((b) => (b.mask & used) !== 0 || chosen.includes(b))) {
      out.push(chosen);
    }
  };
  rec(0, 0, []);
  return out.length > 0 ? out : [[]];
}

/** Evaluates a hand (normally 14 cards) by searching every valid grouping (HE-02, HE-09). */
export function evaluateHand(hand: readonly Card[], ctx: EvalContext = {}): HandEvaluation {
  if (hand.length === 0) {
    return { S: 0, C: 0, controlSets: 0, Wraw: 0, W: 0, M: 0, mjFirstLead: false, groups: [] };
  }
  const cctx = buildContext(hand, ctx);
  const all = combosByMask(hand);
  const bombs = all.filter((x) => x.combo.type === "bomb");
  const pool: IndexedCombo[][] = hand.map(() => []);
  for (const x of all) if (x.combo.type !== "bomb") pool[lowestIndex(x.mask)].push(x);

  const valueCache = new Map<IndexedCombo, number>();
  const valueOf = (x: IndexedCombo) => {
    let v = valueCache.get(x);
    if (v === undefined) {
      v = controlValue(x.combo, cctx);
      valueCache.set(x, v);
    }
    return v;
  };

  type Node = Score & { pick: IndexedCombo | null };
  const memo = new Map<number, Node>();
  const solve = (mask: number): Node => {
    if (mask === 0) return { f: 0, S: 0, C: 0, pick: null };
    const cached = memo.get(mask);
    if (cached) return cached;
    let best: Node | null = null;
    for (const x of pool[lowestIndex(mask)]) {
      if ((x.mask & ~mask) !== 0) continue;
      const rest = solve(mask & ~x.mask);
      if (!Number.isFinite(rest.f)) continue;
      const v = valueOf(x);
      const cand: Node = {
        f: rest.f + contribution(v, x.combo),
        S: rest.S + 1,
        C: rest.C + v,
        pick: x,
      };
      if (best === null || better(cand, best)) best = cand;
    }
    const result = best ?? { f: -Infinity, S: 0, C: 0, pick: null };
    memo.set(mask, result);
    return result;
  };

  const full = (1 << hand.length) - 1;
  let bestTotal: (Score & { sets: IndexedCombo[] }) | null = null;
  for (const selection of bombSelections(bombs)) {
    let used = 0;
    let f = 0;
    let C = 0;
    for (const b of selection) {
      used |= b.mask;
      const v = valueOf(b);
      f += contribution(v, b.combo);
      C += v;
    }
    const restMask = full & ~used;
    const rest = solve(restMask);
    if (!Number.isFinite(rest.f)) continue;
    const sets = [...selection];
    for (let m = restMask; m !== 0; ) {
      const node = memo.get(m) ?? solve(m);
      if (!node.pick) break;
      sets.push(node.pick);
      m &= ~node.pick.mask;
    }
    const total = { f: f + rest.f, S: selection.length + rest.S, C: C + rest.C, sets };
    if (bestTotal === null || better(total, bestTotal)) bestTotal = total;
  }
  if (bestTotal === null) throw new Error("Hand cannot be grouped");

  const groups: EvaluatedSet[] = bestTotal.sets.map((x) => ({
    cards: x.combo.cards.map(formatCard),
    type: x.combo.type,
    rank: x.combo.rank,
    ...(x.combo.phoenixAs !== undefined ? { phoenixAs: x.combo.phoenixAs } : {}),
    control: valueOf(x),
  }));
  const controlSets = groups.filter((g) => g.control > 0).length;
  const mjFirstLead = bestTotal.sets.some((x) => hasMJ(x.combo) && valueOf(x) === 0);
  const Wraw = bestTotal.S - controlSets;
  const W = Wraw - (mjFirstLead ? 1 : 0);
  const C = bestTotal.C;
  return { S: bestTotal.S, C, controlSets, Wraw, W, M: C - (W - 1), mjFirstLead, groups };
}

/** Low singles 2..8 in the chosen grouping (TC-04). The MJ does not count (playbook v1.1). */
export function lowSingles(e: HandEvaluation): string[] {
  return e.groups
    .filter((g) => g.type === "single" && g.rank >= 2 && g.rank <= 8 && g.cards[0] !== "PHX")
    .map((g) => g.cards[0]);
}

export interface PowerPoints {
  P: number;
  hasBomb: boolean;
  breakdown: { item: string; points: number }[];
}

/**
 * Grand Tichu power points on the first 8 cards (GT-01, with the v1.1 clarifications).
 * App interpretation: cards inside a bomb count only through the bomb.
 */
export function powerPoints(hand: readonly Card[]): PowerPoints {
  const breakdown: { item: string; points: number }[] = [];
  const add = (item: string, points: number) => breakdown.push({ item, points });

  // Bombs: the selection with the most bombs (at most 2 fit in 8 cards).
  const bombs = combosByMask(hand).filter((x) => x.combo.type === "bomb");
  let used = 0;
  const selection = bombSelections(bombs).sort((a, b) => b.length - a.length)[0] ?? [];
  for (const b of selection) {
    used |= b.mask;
    add(`bomb ${b.combo.cards.map(formatCard).join(" ")}`, 4);
  }
  const rest = hand.filter((_, i) => (used & (1 << i)) === 0);

  const counts = new Map<number, number>();
  for (const c of rest) if (c.special === null) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  const anyAce = hand.some((c) => c.special === null && c.rank === RANK_A);

  for (const c of rest) {
    if (c.special === "DRG") add("DRG", 3);
    else if (c.special === "PHX") add("PHX", 3);
    else if (c.special === "DOG") add("DOG", -1);
    else if (c.special === null && c.rank === RANK_A) add("A", 2);
    else if (c.special === null && c.rank === 13 && anyAce) add("K με A", 1);
  }
  for (const r of [13, RANK_A]) {
    if ((counts.get(r) ?? 0) >= 2) add(`pair ${r === RANK_A ? "A" : "K"}`, 1);
  }
  // Unconnected = the only card of its rank (consecutive ranks do not connect; EX-01, EX-02).
  const lowSingles = [...counts.entries()].filter(([r, n]) => r >= 2 && r <= 7 && n === 1).length;
  if (lowSingles > 2) add(`${lowSingles} χαμηλά ασύνδετα singles`, -0.5 * (lowSingles - 2));

  return {
    P: breakdown.reduce((s, b) => s + b.points, 0),
    hasBomb: selection.length > 0,
    breakdown,
  };
}
