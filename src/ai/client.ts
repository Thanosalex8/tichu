// Anthropic client: one place for model choice, prompt caching, refusal fallback and cost logging.
// Server-only: the API key is read from the environment (.env.local), never sent to the browser.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import type { Db } from "@/db";
import { llmCalls } from "@/db/schema";
import { playbookBlock } from "./playbook";
import { costUsd, type TokenUsage } from "./pricing";

export const DEFAULT_MODEL = "claude-opus-5-5";

export class NoApiKeyError extends Error {
  constructor() {
    super("Δεν έχει οριστεί ANTHROPIC_API_KEY στο .env.local.");
    this.name = "NoApiKeyError";
  }
}

export class LlmRefusalError extends Error {
  name = "LlmRefusalError";
}

export interface LlmRequest<T> {
  /** What the call is for, stored in llm_calls (e.g. "grader", "explain"). */
  purpose: string;
  /** Role instructions, sent after the cached playbook block. */
  instructions: string;
  user: string;
  /** When given, the reply is constrained to this schema (structured outputs) and parsed. */
  schema?: z.ZodType<T>;
  effort?: "low" | "medium" | "high";
}

export interface LlmResult<T> {
  text: string;
  parsed: T | null;
  model: string;
  usage: TokenUsage;
  costUsd: number;
  latencyMs: number;
}

export type Llm = <T>(req: LlmRequest<T>) => Promise<LlmResult<T>>;

export function coachModel(): string {
  return process.env.COACH_MODEL?.trim() || DEFAULT_MODEL;
}

function assertApiKey() {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  // An unset key lets the SDK fall back to other credential sources (e.g. `ant auth login`);
  // a value that is not an Anthropic key is the .env.local placeholder.
  if (key !== undefined && key !== "" && !key.startsWith("sk-")) throw new NoApiKeyError();
}

/** Creates the app's LLM caller. Every successful call is logged to llm_calls. */
export function createLlm(db: Db, opts: { client?: Anthropic; model?: string } = {}): Llm {
  let client = opts.client;
  return async <T>(req: LlmRequest<T>): Promise<LlmResult<T>> => {
    if (!opts.client) assertApiKey();
    client ??= new Anthropic();
    const model = opts.model ?? coachModel();
    const started = Date.now();

    const res = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      // Refusal fallback on Claude 5-family models (server-side, routed by refusal category).
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: req.effort ?? "medium",
        ...(req.schema ? { format: betaZodOutputFormat(req.schema) } : {}),
      },
      system: [
        { type: "text", text: playbookBlock(), cache_control: { type: "ephemeral" } },
        { type: "text", text: req.instructions },
      ],
      messages: [{ role: "user", content: req.user }],
    });
    const latencyMs = Date.now() - started;

    const usage: TokenUsage = {
      input: res.usage.input_tokens,
      cacheWrite: res.usage.cache_creation_input_tokens ?? 0,
      cacheRead: res.usage.cache_read_input_tokens ?? 0,
      output: res.usage.output_tokens,
    };
    const cost = costUsd(res.model, usage);
    if (cost === null) console.warn(`[llm] no price for model ${res.model}; cost logged as 0`);
    db.insert(llmCalls)
      .values({
        purpose: req.purpose,
        model: res.model,
        inputTokens: usage.input + usage.cacheWrite,
        outputTokens: usage.output,
        cachedTokens: usage.cacheRead,
        costUsd: cost ?? 0,
        latencyMs,
      })
      .run();

    if (res.stop_reason === "refusal") throw new LlmRefusalError("Το μοντέλο αρνήθηκε την απάντηση.");
    const text = res.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    return {
      text,
      parsed: (res.parsed_output ?? null) as T | null,
      model: res.model,
      usage,
      costUsd: cost ?? 0,
      latencyMs,
    };
  };
}
