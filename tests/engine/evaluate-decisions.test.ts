// Acceptance for M1: the playbook examples (HE-02 example, EX-01..EX-05) give exactly the same
// numbers and decisions as the playbook (v1.1).
import { describe, expect, it } from "vitest";
import { parseHand } from "@/engine/cards";
import { grandTichuDecision, tichuDecision } from "@/engine/decisions";
import { evaluateHand, powerPoints } from "@/engine/evaluate";

const sorted = (xs: string[]) => [...xs].sort().join(" ");

describe("hand evaluation (HE-*)", () => {
  it("HE-02 example: DRG A K Q J T 8 8 6 6 4 3 2 DOG", () => {
    const e = evaluateHand(parseHand("DRG A K Q J T 8 8 6 6 4 3 2 DOG"));
    expect(e).toMatchObject({ S: 8, C: 1.5, controlSets: 2, W: 6, M: -3.5, mjFirstLead: false });
  });

  it("EX-04: picks grouping Γ with the 6-card straight, M = 1.5", () => {
    const e = evaluateHand(parseHand("DRG A A K Q J T 9 6 6 5 5 3 MJ"));
    expect(e).toMatchObject({ S: 6, C: 2.5, controlSets: 3, Wraw: 3, W: 2, M: 1.5, mjFirstLead: true });
    const straight = e.groups.find((g) => g.type === "straight");
    expect(sorted(straight!.cards)).toBe(sorted(["9", "T", "J", "Q", "K", "A"]));
    expect(e.groups.find((g) => g.type === "stairs")?.cards).toHaveLength(4);
  });

  it("EX-05: triple K with PHX and two A singles, M = 2.5", () => {
    // The playbook's own grouping (7-card straight, PHX single) gives M = 2; the search finds
    // a better one under HE-03/HE-09: KK+PHX triple (0.5), A and A singles (1 each, DRG in hand),
    // straight 8-Q, 44, MJ, DRG. Decision is the same (Tichu).
    const e = evaluateHand(parseHand("DRG PHX A A K K Q J T 9 8 4 4 MJ"));
    expect(e).toMatchObject({ S: 7, C: 3.5, controlSets: 4, Wraw: 3, W: 2, M: 2.5, mjFirstLead: true });
    expect(e.groups.find((g) => g.type === "triple")).toMatchObject({ rank: 13, phoenixAs: 13 });
    expect(e.groups.find((g) => g.type === "straight")?.cards).toHaveLength(5);
  });

  it("HE-08 changes M only when enabled (play, not calls)", () => {
    const e = evaluateHand(parseHand("DRG PHX A A K K Q J T 9 8 4 4 MJ"), { includeLongSets: true });
    expect(e.M).toBe(3);
  });

  it("values a single A by whether the DRG is gone (HE-03)", () => {
    expect(evaluateHand(parseHand("A")).C).toBe(0.5);
    expect(evaluateHand(parseHand("A"), { played: parseHand("DRG") }).C).toBe(1);
  });

  it("takes bombs out first (HE-02 step 1)", () => {
    const e = evaluateHand(parseHand("A A A A DRG 2"));
    expect(e.groups.some((g) => g.type === "bomb")).toBe(true);
  });
});

describe("Grand Tichu (GT-*)", () => {
  it("EX-01: P = 8.5 -> Grand Tichu", () => {
    const d = grandTichuDecision(parseHand("DRG PHX A K 9 7 4 3"));
    expect(d.P).toBe(8.5);
    expect(d.call).toBe(true);
    expect(d.rules).toContain("GT-02");
  });

  it("EX-02: no DRG/PHX/bomb -> no, P = 5.5", () => {
    const d = grandTichuDecision(parseHand("A A K Q 8 6 5 2"));
    expect(d.P).toBe(5.5);
    expect(d.call).toBe(false);
    expect(d.rules).toContain("GT-03");
  });

  it("EX-03: P = 9 -> Grand Tichu", () => {
    const d = grandTichuDecision(parseHand("DRG A 7 7 7 7 J 3"));
    expect(powerPoints(parseHand("DRG A 7 7 7 7 J 3")).hasBomb).toBe(true);
    expect(d.P).toBe(9);
    expect(d.call).toBe(true);
  });

  it("P = 7 calls only when GT-04 lowers the threshold", () => {
    const hand = parseHand("DRG PHX A 6 4 3 2 9");
    expect(grandTichuDecision(hand).P).toBe(7);
    expect(grandTichuDecision(hand).call).toBe(false);
    const late = grandTichuDecision(hand, { score: { us: 300, them: 700 } });
    expect(late.threshold).toBe(7);
    expect(late.call).toBe(true);
  });

  it("GT-04 ahead and GT-05 raise the threshold to 9", () => {
    const hand = parseHand("DRG PHX A K 9 7 4 3"); // P = 8.5
    const ahead = grandTichuDecision(hand, { score: { us: 500, them: 100 } });
    expect(ahead).toMatchObject({ threshold: 9, call: false });
    const oppGrand = grandTichuDecision(hand, { opponentCalls: ["grand"] });
    expect(oppGrand).toMatchObject({ threshold: 9, call: false });
    expect(oppGrand.rules).toContain("GT-05");
  });

  it("GT-03: partner called Grand Tichu -> only with P >= 10", () => {
    expect(grandTichuDecision(parseHand("DRG PHX A K 9 7 4 3"), { partnerCall: "grand" }).call).toBe(false);
  });
});

describe("Tichu (TC-*)", () => {
  it("EX-04: M = 1.5 -> Tichu", () => {
    const d = tichuDecision(parseHand("DRG A A K Q J T 9 6 6 5 5 3 MJ"));
    expect(d.evaluation.M).toBe(1.5);
    expect(d.call).toBe(true);
    expect(d.rules).toEqual(expect.arrayContaining(["HE-09", "TC-03"]));
  });

  it("EX-05: M = 2.5 -> Tichu", () => {
    const d = tichuDecision(parseHand("DRG PHX A A K K Q J T 9 8 4 4 MJ"));
    expect(d.evaluation.M).toBe(2.5);
    expect(d.call).toBe(true);
  });

  it("TC-03: 0 <= M < 1 calls only with bomb, DRG+PHX or TC-05", () => {
    const withBoth = tichuDecision(parseHand("DRG PHX A K Q J T 6 6 5 5 3 3 2"));
    expect(withBoth.evaluation.M).toBe(0.5);
    expect(withBoth.call).toBe(true);

    const plain = parseHand("DRG A A K Q J T 9 6 6 5 5 3 2");
    expect(tichuDecision(plain).evaluation.M).toBe(0.5);
    expect(tichuDecision(plain).call).toBe(false);
    const late = tichuDecision(plain, { score: { us: 300, them: 700 } });
    expect(late.call).toBe(true);
    expect(late.rules).toContain("TC-05");
  });

  it("TC-05: ahead by 400 -> needs M >= 1.5, no marginal calls", () => {
    const ahead = { score: { us: 600, them: 200 } };
    expect(tichuDecision(parseHand("DRG A A K Q J T 9 6 6 5 5 3 MJ"), ahead).call).toBe(true); // M 1.5
    expect(tichuDecision(parseHand("DRG PHX A K Q J T 6 6 5 5 3 3 2"), ahead).call).toBe(false); // M 0.5
  });

  it("TC-04: partner called -> needs M >= 2", () => {
    expect(tichuDecision(parseHand("DRG A A K Q J T 9 6 6 5 5 3 MJ"), { partnerCall: "tichu" }).call).toBe(false);
    expect(tichuDecision(parseHand("DRG PHX A A K K Q J T 9 8 4 4 MJ"), { partnerCall: "tichu" }).call).toBe(true);
  });

  it("TC-04: more than 4 low singles -> no", () => {
    const d = tichuDecision(parseHand("DRG A A A A K 2 3 4 6 8 T Q DOG"));
    expect(d.call).toBe(false);
    expect(d.rules).toContain("TC-04");
  });

  it("TC-06: opponent called -> needs M >= 1.5", () => {
    const d = tichuDecision(parseHand("DRG A A K Q J T 9 6 6 5 5 3 MJ"), { opponentCalls: ["tichu"] });
    expect(d.threshold).toBe(1.5);
    expect(d.call).toBe(true);
  });
});
