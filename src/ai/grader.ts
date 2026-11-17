// LLM grader for drills without a deterministic answer (COACH-PROMPTS.md §1, CO-05).
import Anthropic from "@anthropic-ai/sdk";
import type { Llm } from "./client";
import { type Grade, gradeSchema } from "./grade-schema";
import { graderSystem, graderUser, type Level } from "./prompts";

export type GraderFailure = "no_key" | "auth" | "bad_request" | "invalid_reply" | "other";

export class GraderUnavailableError extends Error {
  name = "GraderUnavailableError";
  constructor(
    message: string,
    readonly kind: GraderFailure,
  ) {
    super(message);
  }
}

/** Errors that a retry cannot fix. */
function failureKind(e: unknown): GraderFailure | null {
  if (e instanceof Error && e.name === "NoApiKeyError") return "no_key";
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "auth";
  if (e instanceof Anthropic.BadRequestError || e instanceof Anthropic.NotFoundError) return "bad_request";
  return null;
}

export interface GraderInput {
  tag: string;
  state: unknown;
  computed: unknown;
  question: string;
  answer: unknown;
  /** Labels of the legal moves, when the drill has them; best/acceptable actions must be among them. */
  legalLabels?: string[];
  level: Level;
}

/** Checks a grade beyond the schema. Returns an error message, or null when it is usable. */
export function checkGrade(g: Grade, legalLabels?: string[]): string | null {
  if (legalLabels && legalLabels.length > 0) {
    const bad = [g.best_action, ...g.acceptable_actions].filter((a) => !legalLabels.includes(a));
    if (bad.length > 0) return `actions not in legal_moves: ${bad.join(", ")}`;
  }
  return null;
}

/** Applies CO-05 constraints the code can enforce. */
export function normalizeGrade(g: Grade): Grade {
  let score = g.score >= 0.75 ? 1 : g.score >= 0.25 ? 0.5 : 0;
  if (!g.covered_by_playbook) score = Math.min(score, 0.5);
  return { ...g, score, correct: score === 1 };
}

/** Grades with the LLM: schema-validated, one retry, then GraderUnavailableError (docs/ARCHITECTURE.md). */
export async function gradeWithLlm(llm: Llm, input: GraderInput): Promise<{ grade: Grade; model: string }> {
  const user = graderUser(input);
  let lastError = "";
  let kind: GraderFailure = "invalid_reply";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await llm({
        purpose: "grader",
        instructions: graderSystem(input.level),
        user,
        schema: gradeSchema,
      });
      const parsed = gradeSchema.safeParse(res.parsed ?? safeJson(res.text));
      if (!parsed.success) {
        lastError = parsed.error.message;
        continue;
      }
      const problem = checkGrade(parsed.data, input.legalLabels);
      if (problem) {
        lastError = problem;
        continue;
      }
      return { grade: normalizeGrade(parsed.data), model: res.model };
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
      const fatal = failureKind(e);
      kind = fatal ?? "other";
      if (fatal) break;
    }
  }
  throw new GraderUnavailableError(lastError, kind);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
