import { describe, expect, it } from "vitest";
import { parseHand } from "@/engine/cards";
import { type Combo, identify } from "@/engine/combos";
import { bombsOutOfTurn, dogLeadTarget, legalMoves, type Move } from "@/engine/legal";
import { scoreRound } from "@/engine/scoring";

const one = (s: string): Combo => identify(parseHand(s))[0];
const show = (moves: Move[]) =>
  moves
    .map((m) => (m.type === "pass" ? "pass" : `${m.type}:${m.rank}`))
    .sort();

describe("legal moves", () => {
  it("allows any combination on lead (R-05)", () => {
    expect(show(legalMoves(parseHand("5 5 9"), null))).toEqual(["pair:5", "single:5", "single:9"]);
  });

  it("follows with higher combinations of the same type or passes (R-06, R-21, R-22)", () => {
    const moves = legalMoves(parseHand("5 T PHX DOG"), one("9"));
    expect(show(moves)).toEqual(["pass", "single:10", "single:9.5"]);
    expect(show(legalMoves(parseHand("A PHX"), one("DRG")))).toEqual(["pass"]);
  });

  it("forces the wish on lead (R-20)", () => {
    expect(show(legalMoves(parseHand("7 7 K"), null, { wish: 7 }))).toEqual(["pair:7", "single:7"]);
  });

  it("forces the wish when following, without pass (R-20)", () => {
    expect(show(legalMoves(parseHand("7 K"), one("5"), { wish: 7 }))).toEqual(["single:7"]);
    // The wished card cannot beat the table: not forced.
    expect(show(legalMoves(parseHand("7 K"), one("9"), { wish: 7 }))).toEqual(["pass", "single:13"]);
  });

  it("does not let the PHX fulfil the wish (R-20)", () => {
    expect(show(legalMoves(parseHand("PHX K"), one("5"), { wish: 7 }))).toEqual([
      "pass",
      "single:13",
      "single:5.5",
    ]);
  });

  it("applies the wish bomb setting (R-20)", () => {
    const hand = parseHand("7 7 7 7 2");
    expect(show(legalMoves(hand, one("9 9"), { wish: 7 }))).toEqual(["bomb:7"]);
    expect(show(legalMoves(hand, one("9 9"), { wish: 7, wishBombRule: "optional" }))).toEqual([
      "bomb:7",
      "pass",
    ]);
  });

  it("allows bombs out of turn, never on the DOG (R-14)", () => {
    const hand = parseHand("3 3 3 3 K");
    expect(show(bombsOutOfTurn(hand, one("A")))).toEqual(["bomb:3"]);
    expect(bombsOutOfTurn(hand, one("DOG"))).toEqual([]);
    expect(bombsOutOfTurn(hand, null)).toEqual([]);
  });

  it("passes the DOG lead to the partner, or the next player after them (R-21)", () => {
    expect(dogLeadTarget(0, [])).toBe(2);
    expect(dogLeadTarget(0, [2])).toBe(3);
    // Partner (3) and the next seat (0) are out: the lead comes back to the DOG player.
    expect(dogLeadTarget(1, [3, 0])).toBe(1);
  });
});

describe("round scoring", () => {
  it("scores a double victory as 200 without card points (R-30, R-34)", () => {
    const r = scoreRound({
      finishOrder: [1, 3],
      tricks: { 0: parseHand("K K"), 1: parseHand("5") },
      calls: { 1: "tichu", 0: "tichu" },
    });
    expect(r.doubleVictory).toBe(true);
    expect(r.team).toEqual([-100, 300]);
  });

  it("gives the last player's tricks to the first and hand to the opponents (R-31..R-34)", () => {
    const r = scoreRound({
      finishOrder: [0, 1, 2],
      tricks: {
        0: parseHand("K K 5"),
        1: parseHand("T T DRG"),
        2: parseHand("5 5"),
        3: parseHand("K"),
      },
      lastHand: parseHand("5 T PHX"),
      calls: { 0: "tichu", 1: "grand" },
    });
    expect(r.cardPoints).toEqual([35, 45]);
    expect(r.callPoints).toEqual([100, -200]);
    expect(r.team).toEqual([135, -155]);
  });

  it("needs three finishers when there is no double victory", () => {
    expect(() => scoreRound({ finishOrder: [0, 1], tricks: {} })).toThrow();
  });
});
