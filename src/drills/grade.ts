// Grades an answer: deterministic in code for GT / Tichu / HAND_EVAL (the LLM only explains),
// LLM grader (CO-05) for everything else. docs/ARCHITECTURE.md "Ροή μιας άσκησης".
import { explain } from "@/ai/coach";
import type { Llm } from "@/ai/client";
import type { Grade } from "@/ai/grade-schema";
import { gradeWithLlm } from "@/ai/grader";
import type { Level } from "@/ai/prompts";
import type { PreparedDrill } from "./index";
import { type Answer, answerSchemas } from "./schema";

export class AnswerError extends Error {
  name = "AnswerError";
}

export interface GradeOutcome {
  grade: Grade;
  /** Who decided the score. */
  source: "engine" | "llm";
  /** Model that wrote the explanation or grade; null when the coach was unavailable. */
  model: string | null;
  /** The answer as stored in attempts.answer_json. */
  answer: unknown;
}

const fmt = (n: number | undefined) => (n === undefined ? "?" : String(n));

function computedOf(d: PreparedDrill): Grade["computed"] {
  const c = d.computed;
  return { S: c.S ?? null, C: c.C ?? null, W: c.W ?? null, M: c.M ?? null, P: c.P ?? null };
}

function parseAnswer<T extends PreparedDrill["type"]>(type: T, raw: unknown): Answer[T] {
  const r = answerSchemas[type].safeParse(raw);
  if (!r.success) throw new AnswerError(`Μη έγκυρη απάντηση: ${r.error.message}`);
  return r.data as Answer[T];
}

/** Deterministic grade without the explanation text. */
function engineGrade(d: PreparedDrill, raw: unknown): { grade: Omit<Grade, "explanation">; fallback: string } {
  const base = {
    acceptable_actions: [],
    computed: computedOf(d),
    topic_tags: [d.tag],
    covered_by_playbook: true,
  };
  if (d.type === "grand_tichu" || d.type === "tichu") {
    const a = parseAnswer(d.type, raw);
    const dec = d.computed.decision!;
    const correct = a.call === dec.call;
    const name = d.type === "grand_tichu" ? "Grand Tichu" : "Tichu";
    const numbers =
      d.type === "grand_tichu" ? `P = ${fmt(d.computed.P)}` : `S = ${fmt(d.computed.S)}, C = ${fmt(d.computed.C)}, W = ${fmt(d.computed.W)}, M = ${fmt(d.computed.M)}`;
    return {
      grade: {
        ...base,
        correct,
        score: correct ? 1 : 0,
        user_action: a.call ? "call" : "no_call",
        best_action: dec.call ? "call" : "no_call",
        rules_applied: dec.rules,
        mistake_type: correct ? "none" : a.call ? "overcall" : "undercall",
      },
      fallback: `Σωστή απάντηση: ${dec.call ? `δήλωσε ${name}` : `μη δηλώσεις ${name}`}. ${numbers}, κατώφλι ${dec.threshold}. Κανόνες: ${dec.rules.join(", ")}.`,
    };
  }
  if (d.type === "hand_eval") {
    const a = parseAnswer("hand_eval", raw);
    const c = d.computed;
    const correct = a.S === c.S && a.C === c.C && a.W === c.W && a.M === c.M;
    const show = (x: { S?: number; C?: number; W?: number; M?: number }) =>
      `S=${fmt(x.S)} C=${fmt(x.C)} W=${fmt(x.W)} M=${fmt(x.M)}`;
    return {
      grade: {
        ...base,
        correct,
        score: correct ? 1 : 0,
        user_action: show(a),
        best_action: show(c),
        rules_applied: d.playbook_refs.filter((r) => r.startsWith("HE-")),
        mistake_type: correct ? "none" : "miscount",
      },
      fallback: `Σωστό: ${show(c)}. Ομαδοποίηση: ${(c.grouping ?? []).join(" · ")}.`,
    };
  }
  throw new Error(`No deterministic grading for ${d.type}`);
}

/** Readable answer for the LLM grader and for user_action. */
function describeAnswer(d: PreparedDrill, raw: unknown): { answer: unknown; userAction: string } {
  const hand = d.state.hand;
  switch (d.type) {
    case "passing": {
      const a = parseAnswer("passing", raw);
      const idx = [a.left, a.partner, a.right];
      if (new Set(idx).size !== 3 || idx.some((i) => i < 0 || i >= hand.length)) {
        throw new AnswerError("Διάλεξε τρεις διαφορετικές κάρτες από το χέρι σου.");
      }
      const answer = { left: hand[a.left], partner: hand[a.partner], right: hand[a.right] };
      return {
        answer,
        userAction: `αριστερά: ${answer.left}, partner: ${answer.partner}, δεξιά: ${answer.right}`,
      };
    }
    case "wish": {
      const a = parseAnswer("wish", raw);
      const label = a.wish === "none" ? "κανένα wish" : `wish ${"23456789TJQKA"[a.wish - 2]}`;
      return { answer: { wish: label }, userAction: label };
    }
    case "play": {
      const a = parseAnswer("play", raw);
      const move = d.legalMoves[a.move];
      if (!move) throw new AnswerError("Η κίνηση δεν είναι στις νόμιμες κινήσεις.");
      return { answer: { move: move.label }, userAction: move.label };
    }
    case "dragon_gift": {
      const a = parseAnswer("dragon_gift", raw);
      const label = a.to === "left" ? "αριστερός" : "δεξιός";
      return { answer: { give_dragon_trick_to: `${label} αντίπαλος` }, userAction: label };
    }
    default:
      throw new Error(`No LLM grading for ${d.type}`);
  }
}

const isDeterministic = (d: PreparedDrill) =>
  d.type === "grand_tichu" || d.type === "tichu" || d.type === "hand_eval";

/** Seat legend sent with every state (seats in state_json are numbers). */
export const SEAT_LEGEND = {
  "0": "εσύ (ο μαθητής)",
  "1": "δεξιός αντίπαλος (παίζει μετά από σένα)",
  "2": "partner",
  "3": "αριστερός αντίπαλος (παίζει πριν από σένα)",
} as const;

/**
 * State as the LLM sees it (docs/SPEC.md state_json): the situation text, which seat is which,
 * and the legal moves as labels.
 */
export function stateForLlm(d: PreparedDrill) {
  return {
    situation: d.context,
    seats: SEAT_LEGEND,
    ...d.state,
    ...(d.legalMoves.length > 0 ? { legal_moves: d.legalMoves.map((m) => m.label) } : {}),
  };
}

export async function gradeAnswer(
  d: PreparedDrill,
  raw: unknown,
  deps: { llm: Llm; level: Level },
): Promise<GradeOutcome> {
  if (isDeterministic(d)) {
    const { grade, fallback } = engineGrade(d, raw);
    const exp = await explain(deps.llm, {
      tag: d.tag,
      state: stateForLlm(d),
      computed: d.computed,
      question: d.question,
      answer: raw,
      result: grade,
      level: deps.level,
    });
    return {
      grade: { ...grade, explanation: exp?.text ?? fallback },
      source: "engine",
      model: exp?.model ?? null,
      answer: raw,
    };
  }

  const { answer, userAction } = describeAnswer(d, raw);
  const { grade, model } = await gradeWithLlm(deps.llm, {
    tag: d.tag,
    state: stateForLlm(d),
    computed: d.computed,
    question: d.question,
    answer,
    legalLabels: d.type === "play" ? d.legalMoves.map((m) => m.label) : undefined,
    level: deps.level,
  });
  let final: Grade = { ...grade, user_action: userAction };
  if (d.type === "play") {
    // Move labels are exact, so the code can score consistently with best/acceptable actions (CO-05).
    let score = userAction === grade.best_action ? 1 : grade.acceptable_actions.includes(userAction) ? 0.5 : 0;
    if (!grade.covered_by_playbook) score = Math.min(score, 0.5);
    final = {
      ...final,
      score,
      correct: score === 1,
      mistake_type: score === 1 ? "none" : grade.mistake_type === "none" ? "other" : grade.mistake_type,
    };
  }
  return { grade: final, source: "llm", model, answer };
}
