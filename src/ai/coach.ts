// Coach explanations for drills whose answer the code already computed (COACH-PROMPTS.md §2).
import type { Llm } from "./client";
import { explainSystem, explainUser, type Level } from "./prompts";

export interface ExplainInput {
  tag: string;
  state: unknown;
  computed: unknown;
  question: string;
  answer: unknown;
  result: unknown;
  level: Level;
}

/** Returns the explanation and the model, or null when the LLM is unavailable. */
export async function explain(
  llm: Llm,
  input: ExplainInput,
): Promise<{ text: string; model: string } | null> {
  try {
    const res = await llm({
      purpose: "explain",
      instructions: explainSystem(input.level),
      user: explainUser(input),
    });
    return res.text ? { text: res.text, model: res.model } : null;
  } catch (e) {
    console.warn("[coach] explanation failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
