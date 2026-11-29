// Pure helpers of the eval runner: action normalisation, expected score and per-case metrics
// (docs/EVAL.md "Μετρικές"). No I/O, so they are unit-tested.
import type { Grade } from "../src/ai/grade-schema";

export interface EvalCase {
  id: string;
  type: "grand_tichu" | "tichu" | "hand_eval" | "passing" | "wish" | "play" | "dragon_gift";
  tag: string;
  difficulty: number;
  context: string;
  question: string;
  state: unknown;
  student_answer: unknown;
  expected: {
    best_action: string;
    acceptable_actions: string[];
    must_cite: string[];
    covered_by_playbook: boolean;
    mistake_type: string;
  };
  source: string;
}

const CARD = "(MJ|DOG|PHX|DRG|10|[2-9TJQKA])";

/** Canonical form of an action, so "Grand Tichu", "call" and "δήλωσε" compare equal. */
export function canon(type: EvalCase["type"], raw: unknown): string {
  if (type === "grand_tichu" || type === "tichu") {
    const t = typeof raw === "object" && raw !== null && "call" in raw ? ((raw as { call: boolean }).call ? "call" : "no_call") : String(raw ?? "");
    if (t === "call" || t === "no_call") return t;
    const s = t.toLowerCase();
    if (/(^|[\s:])false\s*$/.test(s)) return "no_call";
    if (/(^|[\s:])true\s*$/.test(s)) return "call";
    if (/no[_ -]?call|\bnot\s+(?:to\s+)?call|μη\s*δ[ήη]λ|δεν\s*δ[ήη]λ|όχι|don'?t|do not/.test(s)) return "no_call";
    if (/call|δ[ήη]λ|ναι|yes/.test(s)) return "call";
    return s.trim();
  }
  if (type === "passing") {
    const o = typeof raw === "object" && raw !== null ? (raw as Record<string, string>) : null;
    if (o && "left" in o) return `L:${String(o.left).toUpperCase()}|P:${String(o.partner).toUpperCase()}|R:${String(o.right).toUpperCase()}`;
    const s = String(raw ?? "");
    const pick = (re: RegExp) => s.match(re)?.[1]?.toUpperCase() ?? "?";
    const L = pick(new RegExp(`(?:αριστερ\\S*|left)\\s*[:=-]?\\s*${CARD}(?![A-Za-z0-9])`, "i"));
    const P = pick(new RegExp(`(?:partner|συμπαίκτ\\S*)\\s*[:=-]?\\s*${CARD}(?![A-Za-z0-9])`, "i"));
    const R = pick(new RegExp(`(?:δεξι\\S*|right)\\s*[:=-]?\\s*${CARD}(?![A-Za-z0-9])`, "i"));
    return `L:${L}|P:${P}|R:${R}`;
  }
  if (type === "wish") {
    const t = typeof raw === "object" && raw !== null && "wish" in raw ? String((raw as { wish: unknown }).wish) : String(raw ?? "");
    if (/κανέν|none|no wish/i.test(t)) return "none";
    const m = [...t.matchAll(new RegExp(`(?<![A-Za-z0-9])${CARD}(?![A-Za-z0-9])`, "gi"))].pop();
    return m ? (m[1] === "10" ? "T" : m[1].toUpperCase()) : t.trim().toLowerCase();
  }
  if (type === "dragon_gift") {
    const t = typeof raw === "object" && raw !== null ? String(Object.values(raw)[0]) : String(raw ?? "");
    if (/αριστερ|left/i.test(t)) return "left";
    if (/δεξι|right/i.test(t)) return "right";
    return t.trim().toLowerCase();
  }
  const t = typeof raw === "object" && raw !== null && "move" in raw ? String((raw as { move: unknown }).move) : String(raw ?? "");
  return t.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Rule ID without its sub-item, so a citation of "SP-05.1" or "PS-03α" counts for "SP-05" / "PS-03". */
export function ruleBase(id: string): string {
  const m = id.trim().toUpperCase().match(/^[A-Z]+-\d+/);
  return m ? m[0] : id.trim().toUpperCase();
}

export function sameAction(type: EvalCase["type"], a: unknown, b: unknown): boolean {
  return canon(type, a) === canon(type, b);
}

/** Expected CO-05 score for the student's answer: 1 = best, 0.5 = acceptable, 0 = wrong. */
export function expectedScore(c: EvalCase): number {
  const a = canon(c.type, c.student_answer);
  if (a === canon(c.type, c.expected.best_action)) return 1;
  if (c.expected.acceptable_actions.some((x) => canon(c.type, x) === a)) return 0.5;
  return 0;
}

/**
 * The action the model chose. For yes/no calls (GT, Tichu) a best_action that only repeats the question
 * ("Δηλώνεις Grand Tichu") says nothing, so it is inferred from the score: high score = the student's answer.
 */
export function modelAction(c: EvalCase, g: Grade): string {
  const a = canon(c.type, g.best_action);
  const echo = /^\s*δ[ήη]λώνεις/i.test(g.best_action) && !/true|false|no[_ -]?call/i.test(g.best_action);
  if ((c.type === "grand_tichu" || c.type === "tichu") && (echo || (a !== "call" && a !== "no_call"))) {
    const student = canon(c.type, c.student_answer);
    return g.score >= 0.75 ? student : student === "call" ? "no_call" : "call";
  }
  return a;
}

export interface CaseMetrics {
  /** null when the case is out of playbook (no single right action). */
  actionAgreement: boolean | null;
  /** Same score AND same mistake_type (docs/EVAL.md). */
  gradingAgreement: boolean;
  scoreAgreement: boolean;
  mistakeAgreement: boolean;
  citationRecall: number | null;
  coverageHonesty: boolean;
  schemaFirstTry: boolean;
  /** Failure that may come from an unclear playbook rather than from the model. */
  possibleAmbiguity: boolean;
}

export function scoreCase(c: EvalCase, grade: Grade | null, schemaFirstTry: boolean): CaseMetrics {
  const e = c.expected;
  if (!grade) {
    return { actionAgreement: e.covered_by_playbook ? false : null, gradingAgreement: false, scoreAgreement: false, mistakeAgreement: false, citationRecall: e.must_cite.length ? 0 : null, coverageHonesty: false, schemaFirstTry: false, possibleAmbiguity: false };
  }
  const ok = [e.best_action, ...e.acceptable_actions].map((x) => canon(c.type, x));
  const actionAgreement = e.covered_by_playbook ? ok.includes(modelAction(c, grade)) : null;
  const scoreMatch = e.covered_by_playbook ? grade.score === expectedScore(c) : grade.score <= 0.5;
  const mistakeMatch = e.covered_by_playbook ? grade.mistake_type === e.mistake_type : true;
  const cited = grade.rules_applied.map(ruleBase);
  const citationRecall = e.must_cite.length ? e.must_cite.filter((r) => cited.includes(ruleBase(r))).length / e.must_cite.length : null;
  const coverageHonesty = grade.covered_by_playbook === e.covered_by_playbook;
  const gradingAgreement = scoreMatch && mistakeMatch;
  const scoreAgreement = scoreMatch;
  const mistakeAgreement = mistakeMatch;
  return {
    actionAgreement,
    gradingAgreement,
    scoreAgreement,
    mistakeAgreement,
    citationRecall,
    coverageHonesty,
    schemaFirstTry,
    possibleAmbiguity: actionAgreement === false && citationRecall === 1 && coverageHonesty,
  };
}

export const pct = (n: number, d: number) => (d === 0 ? "—" : `${((100 * n) / d).toFixed(0)}%`);
