// Round scoring (R-25, R-30..R-34). Seats 0..3; team 0 = seats 0 and 2, team 1 = seats 1 and 3.
import { type Card, sumPoints } from "./cards";

export type Call = "tichu" | "grand" | null;

export interface RoundResult {
  /** Seats in the order they went out. At least the first two; the rest are inferred. */
  finishOrder: number[];
  /** Cards in the tricks each seat won during the round (DRG tricks already given away). */
  tricks: Record<number, Card[]>;
  /** Cards still in the hand of the last player (empty on a double victory). */
  lastHand?: Card[];
  calls?: Partial<Record<number, Call>>;
}

export interface RoundScore {
  team: [number, number];
  doubleVictory: boolean;
  cardPoints: [number, number];
  callPoints: [number, number];
}

export const teamOf = (seat: number): 0 | 1 => (seat % 2 === 0 ? 0 : 1);

export function scoreRound(r: RoundResult): RoundScore {
  const [first, second] = r.finishOrder;
  if (first === undefined || second === undefined) {
    throw new Error("finishOrder needs at least the first two seats");
  }
  const cardPoints: [number, number] = [0, 0];
  const doubleVictory = teamOf(first) === teamOf(second);

  if (doubleVictory) {
    // R-30: 200 for the team, card points are not counted.
    cardPoints[teamOf(first)] = 200;
  } else {
    if (r.finishOrder.length < 3) {
      throw new Error("finishOrder needs the first three seats when there is no double victory");
    }
    const order = [...r.finishOrder];
    for (let s = 0; s < 4; s++) if (!order.includes(s)) order.push(s);
    const last = order[3];
    for (let s = 0; s < 4; s++) {
      const points = sumPoints(r.tricks[s] ?? []);
      // R-31: the last player's tricks go to the first player out.
      const receiver = s === last ? first : s;
      cardPoints[teamOf(receiver)] += points;
    }
    // R-31: the last player's remaining hand goes to the opposing team.
    cardPoints[1 - teamOf(last)] += sumPoints(r.lastHand ?? []);
  }

  const callPoints: [number, number] = [0, 0];
  for (const [seatStr, call] of Object.entries(r.calls ?? {})) {
    if (!call) continue;
    const seat = Number(seatStr);
    const value = call === "grand" ? 200 : 100; // R-32, R-33
    callPoints[teamOf(seat)] += seat === first ? value : -value;
  }

  return {
    team: [cardPoints[0] + callPoints[0], cardPoints[1] + callPoints[1]],
    doubleVictory,
    cardPoints,
    callPoints,
  };
}
