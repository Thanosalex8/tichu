import { describe, expect, it } from "vitest";
import { canon, type EvalCase, expectedScore, scoreCase } from "../evals/lib";
import type { Grade } from "@/ai/grade-schema";

const base: EvalCase = {
  id: "T", type: "play", tag: "FOLLOW", difficulty: 1, context: "", question: "", state: {},
  student_answer: { move: "single A" },
  expected: { best_action: "single 9", acceptable_actions: ["single J"], must_cite: ["FL-02"], covered_by_playbook: true, mistake_type: "wasted_control" },
  source: "test",
};
const grade = (o: Partial<Grade> = {}): Grade => ({
  correct: false, score: 0, user_action: "single A", best_action: "single 9", acceptable_actions: [], rules_applied: ["FL-02"],
  computed: { S: null, C: null, W: null, M: null, P: null }, explanation: "x", topic_tags: [], mistake_type: "wasted_control", covered_by_playbook: true, ...o,
});

describe("eval helpers", () => {
  it("normalises GT/Tichu answers in English and Greek", () => {
    for (const s of ["call", "Call", "δήλωσε Grand Tichu", "yes"]) expect(canon("grand_tichu", s)).toBe("call");
    for (const s of ["no_call", "no call", "Μη δηλώσεις", "όχι"]) expect(canon("tichu", s)).toBe("no_call");
    expect(canon("tichu", { call: false })).toBe("no_call");
    expect(canon("tichu", "true")).toBe("call");
    expect(canon("tichu", "Δηλώνεις Tichu: false")).toBe("no_call");
    for (const s of ["not call", "Not call", "do not call", "not to call"]) expect(canon("tichu", s)).toBe("no_call");
  });
  it("normalises passing answers", () => {
    const a = canon("passing", { left: "2", partner: "DRG", right: "3" });
    expect(canon("passing", "αριστερά: 2, partner: DRG, δεξιά: 3")).toBe(a);
    expect(canon("passing", "left: 2, partner: drg, right: 3")).toBe(a);
  });
  it("normalises wish and dragon answers", () => {
    expect(canon("wish", "wish 9")).toBe("9");
    expect(canon("wish", { wish: "wish T" })).toBe("T");
    expect(canon("wish", "wish 10")).toBe("T");
    expect(canon("wish", "κανένα wish")).toBe("none");
    expect(canon("dragon_gift", "δεξιός αντίπαλος")).toBe("right");
    expect(canon("dragon_gift", { give_dragon_trick_to: "αριστερός αντίπαλος" })).toBe("left");
  });
  it("computes the expected score", () => {
    expect(expectedScore(base)).toBe(0);
    expect(expectedScore({ ...base, student_answer: { move: "single J" } })).toBe(0.5);
    expect(expectedScore({ ...base, student_answer: { move: "single 9" } })).toBe(1);
  });
  it("scores a matching grade", () => {
    const m = scoreCase(base, grade(), true);
    expect(m).toMatchObject({ actionAgreement: true, gradingAgreement: true, citationRecall: 1, coverageHonesty: true, possibleAmbiguity: false });
  });
  it("flags a disagreement with full citations as possible ambiguity", () => {
    const m = scoreCase(base, grade({ best_action: "single K" }), true);
    expect(m.actionAgreement).toBe(false);
    expect(m.possibleAmbiguity).toBe(true);
  });
  it("does not flag ambiguity when the action matched but the grading label differs", () => {
    const m = scoreCase(base, grade({ mistake_type: "hurt_partner" }), true);
    expect(m.gradingAgreement).toBe(false);
    expect(m.possibleAmbiguity).toBe(false);
  });
  it("counts a sub-item citation for its parent rule", () => {
    const c = { ...base, expected: { ...base.expected, must_cite: ["SP-05", "PS-03", "BM-02"] } };
    expect(scoreCase(c, grade({ rules_applied: ["SP-05.1", "ps-03α", "BM-02"] }), true).citationRecall).toBe(1);
    expect(scoreCase(c, grade({ rules_applied: ["SP-04", "PS-06"] }), true).citationRecall).toBe(0);
  });
  it("handles out-of-playbook cases", () => {
    const oop = { ...base, expected: { ...base.expected, best_action: "n/a", covered_by_playbook: false, must_cite: [] } };
    expect(scoreCase(oop, grade({ covered_by_playbook: false, score: 0.5 }), true)).toMatchObject({ actionAgreement: null, gradingAgreement: true, coverageHonesty: true });
    expect(scoreCase(oop, grade({ score: 1 }), true)).toMatchObject({ gradingAgreement: false, coverageHonesty: false });
  });
  it("infers a yes/no call from the score when best_action only repeats the question", () => {
    const gt: EvalCase = { ...base, type: "grand_tichu", student_answer: { call: true }, expected: { ...base.expected, best_action: "no_call", acceptable_actions: [], mistake_type: "overcall" } };
    // model says "Δηλώνεις Grand Tichu" but gives score 0 to a "call" answer => it means no_call
    expect(scoreCase(gt, grade({ best_action: "Δηλώνεις Grand Tichu", score: 0, mistake_type: "overcall" }), true).actionAgreement).toBe(true);
    expect(scoreCase(gt, grade({ best_action: "Δηλώνεις Grand Tichu", score: 1, mistake_type: "none" }), true).actionAgreement).toBe(false);
  });
  it("counts a missing grade as a failure", () => {
    expect(scoreCase(base, null, false)).toMatchObject({ actionAgreement: false, gradingAgreement: false, schemaFirstTry: false });
  });
});
