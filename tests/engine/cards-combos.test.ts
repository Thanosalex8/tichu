import { describe, expect, it } from "vitest";
import { formatCard, fullDeck, parseCard, parseHand, sumPoints } from "@/engine/cards";
import { beats, type Combo, identify, phoenixOver } from "@/engine/combos";

const one = (s: string): Combo => {
  const all = identify(parseHand(s));
  expect(all).toHaveLength(1);
  return all[0];
};

describe("cards", () => {
  it("builds the 56-card deck worth 100 points (R-02, R-25)", () => {
    const deck = fullDeck();
    expect(deck).toHaveLength(56);
    expect(new Set(deck.map(formatCard)).size).toBe(56);
    expect(sumPoints(deck)).toBe(100);
  });

  it("parses and formats the playbook notation", () => {
    expect(formatCard(parseCard("Kj"))).toBe("Kj");
    expect(parseCard("T").rank).toBe(10);
    expect(parseCard("MJ").rank).toBe(1);
    expect(parseCard("DRG").rank).toBe(15);
    expect(parseHand("DRG PHX A A").map(formatCard)).toEqual(["DRG", "PHX", "A", "A"]);
    expect(() => parseCard("10")).toThrow();
  });
});

describe("combos", () => {
  it("recognises basic combinations (R-10..R-13)", () => {
    expect(one("5 5")).toMatchObject({ type: "pair", rank: 5 });
    expect(one("Q Q Q")).toMatchObject({ type: "triple", rank: 12 });
    expect(one("7 7 8 8")).toMatchObject({ type: "stairs", rank: 8, length: 4 });
    expect(identify(parseHand("7 7 9 9"))).toEqual([]);
    expect(one("K K K 5 5")).toMatchObject({ type: "fullhouse", rank: 13 });
    expect(one("9 T J Q K")).toMatchObject({ type: "straight", rank: 13, length: 5 });
    expect(identify(parseHand("9 T J Q"))).toEqual([]);
  });

  it("uses the MJ as 1 only in straights (R-13, R-20)", () => {
    expect(one("MJ 2 3 4 5")).toMatchObject({ type: "straight", rank: 5 });
    expect(one("MJ")).toMatchObject({ type: "single", rank: 1 });
    expect(identify(parseHand("MJ PHX"))).toEqual([]);
  });

  it("uses the PHX as a wild card, never in a bomb (R-22)", () => {
    expect(one("MJ 2 3 4 PHX")).toMatchObject({ type: "straight", rank: 5, phoenixAs: 5 });
    expect(one("A PHX")).toMatchObject({ type: "pair", rank: 14 });
    const fh = identify(parseHand("K K 5 5 PHX"));
    expect(fh.map((c) => [c.type, c.rank]).sort()).toEqual([
      ["fullhouse", 13],
      ["fullhouse", 5],
    ]);
    expect(identify(parseHand("3 3 3 3 PHX"))).toEqual([]);
    expect(identify(parseHand("3 3 3 PHX")).some((c) => c.type === "bomb")).toBe(false);
    // Open-ended straight: PHX at either end.
    const st = identify(parseHand("9 T J Q PHX")).map((c) => c.rank).sort((a, b) => a - b);
    expect(st).toEqual([12, 13]);
  });

  it("recognises bombs (R-14)", () => {
    expect(one("3 3 3 3")).toMatchObject({ type: "bomb", bombKind: "four", rank: 3 });
    const sf = identify(parseHand("5j 6j 7j 8j 9j"));
    expect(sf.find((c) => c.type === "bomb")).toMatchObject({ bombKind: "straightflush", rank: 9 });
    expect(sf.some((c) => c.type === "straight")).toBe(true);
    expect(identify(parseHand("5j 6j 7j 8j 9s")).some((c) => c.type === "bomb")).toBe(false);
  });

  it("keeps DOG and DRG alone (R-21, R-23)", () => {
    expect(one("DOG")).toMatchObject({ type: "dog" });
    expect(one("DRG")).toMatchObject({ type: "single", rank: 15 });
    expect(identify(parseHand("DRG PHX"))).toEqual([]);
  });

  it("compares combinations (R-06, R-14, R-22, R-23)", () => {
    expect(beats(one("9 9"), one("8 8"))).toBe(true);
    expect(beats(one("8 8"), one("9 9"))).toBe(false);
    expect(beats(one("T J Q K A"), one("2 3 4 5 6 7"))).toBe(false); // different length
    expect(beats(one("2 2 2 2"), one("T J Q K A"))).toBe(true);
    expect(beats(one("3 3 3 3"), one("2 2 2 2"))).toBe(true);
    const sf = identify(parseHand("2j 3j 4j 5j 6j")).find((c) => c.type === "bomb")!;
    expect(beats(sf, one("A A A A"))).toBe(true);
    expect(beats(one("A A A A"), sf)).toBe(false);
    expect(beats(one("2 2 2 2"), one("DOG"))).toBe(false);
    expect(beats(one("DRG"), one("A"))).toBe(true);
    const phx = one("PHX");
    expect(phx.rank).toBe(1.5);
    expect(phoenixOver(phx, one("A")).rank).toBe(14.5);
    expect(beats(phx, one("A"))).toBe(true);
    expect(beats(phx, one("DRG"))).toBe(false);
    expect(beats(one("A"), phoenixOver(phx, one("A")))).toBe(false);
  });
});
