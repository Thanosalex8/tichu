// Deterministic call decisions: Grand Tichu (GT-02..GT-05) and Tichu (TC-03..TC-06).
// Heuristic rules (GT-04, GT-05, TC-05, TC-06) are applied as threshold adjustments, as the
// strong rules themselves refer to them (GT-02 -> GT-04, TC-03 -> TC-05).
import type { Card } from "./cards";
import { evaluateHand, type HandEvaluation, lowSingles, powerPoints, type PowerPoints } from "./evaluate";

export type CallKind = "tichu" | "grand";

export interface CallContext {
  /** Match score before this round. Defaults to 0-0. */
  score?: { us: number; them: number };
  /** Partner's call so far, if any. */
  partnerCall?: CallKind | null;
  /** Calls made by the opponents so far. */
  opponentCalls?: CallKind[];
}

export interface GrandTichuDecision {
  call: boolean;
  P: number;
  power: PowerPoints;
  threshold: number;
  rules: string[];
}

export interface TichuDecision {
  call: boolean;
  evaluation: HandEvaluation;
  /** Minimum M for a clear call (1 by default). */
  threshold: number;
  rules: string[];
}

function scoreOf(ctx: CallContext) {
  const { us, them } = ctx.score ?? { us: 0, them: 0 };
  return {
    behindLate: them - us >= 300 && them >= 700, // GT-04, TC-05
    aheadBy: us - them,
  };
}

export function grandTichuDecision(hand8: readonly Card[], ctx: CallContext = {}): GrandTichuDecision {
  const power = powerPoints(hand8);
  const P = power.P;
  const rules = ["GT-01"];
  const hasDragon = hand8.some((c) => c.special === "DRG");
  const hasPhoenix = hand8.some((c) => c.special === "PHX");

  // GT-02 base threshold, adjusted by GT-04 and GT-05.
  let threshold = 8;
  const { behindLate, aheadBy } = scoreOf(ctx);
  if (behindLate) {
    threshold = 7;
    rules.push("GT-04");
  } else if (aheadBy >= 300) {
    threshold = 9;
    rules.push("GT-04");
  }
  if (ctx.opponentCalls?.includes("grand")) {
    threshold += 1;
    rules.push("GT-05");
  }

  // GT-03 prohibitions override GT-02.
  if (!hasDragon && !hasPhoenix && !power.hasBomb) {
    return { call: false, P, power, threshold, rules: [...rules, "GT-03"] };
  }
  if (ctx.partnerCall === "grand") {
    return { call: P >= 10, P, power, threshold: 10, rules: [...rules, "GT-03"] };
  }
  return { call: P >= threshold, P, power, threshold, rules: [...rules, "GT-02"] };
}

export function tichuDecision(hand14: readonly Card[], ctx: CallContext = {}): TichuDecision {
  const evaluation = evaluateHand(hand14);
  const M = evaluation.M;
  const rules = ["HE-05", "HE-09"];
  const { behindLate, aheadBy } = scoreOf(ctx);

  // TC-04 prohibitions override TC-03.
  if (ctx.partnerCall) {
    return { call: M >= 2, evaluation, threshold: 2, rules: [...rules, "TC-04"] };
  }
  if (lowSingles(evaluation).length > 4) {
    return { call: false, evaluation, threshold: 1, rules: [...rules, "TC-04"] };
  }

  // TC-03 with TC-05 / TC-06 adjustments.
  let threshold = 1;
  let marginalAllowed = true;
  if (aheadBy >= 400) {
    threshold = 1.5;
    marginalAllowed = false;
    rules.push("TC-05");
  }
  if ((ctx.opponentCalls ?? []).length > 0) {
    threshold = Math.max(threshold, 1.5);
    marginalAllowed = false;
    rules.push("TC-06");
  }
  rules.push("TC-03");
  if (M >= threshold) return { call: true, evaluation, threshold, rules };

  if (marginalAllowed && M >= 0 && M < 1) {
    const hasBomb = evaluation.groups.some((g) => g.type === "bomb");
    const dragonAndPhoenix =
      hand14.some((c) => c.special === "DRG") && hand14.some((c) => c.special === "PHX");
    if (behindLate) rules.push("TC-05");
    return { call: hasBomb || dragonAndPhoenix || behindLate, evaluation, threshold, rules };
  }
  return { call: false, evaluation, threshold, rules };
}
