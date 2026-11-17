// Anthropic client: one place for model choice, prompt caching, refusal fallback and cost logging.
// Server-only: the API key is read from the environment (.env.local), never sent to the browser.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Db } from "@/db";
import { llmCalls } from "@/db/schema";
import { playbookBlock } from "./playbook";
import { costUsd, type TokenUsage } from "./pricing";

export const DEFAULT_MODEL = "claude-opus-5-5";
export const DEFAULT_OLLAMA_MODEL = "qwen3:32b";

export type Provider = "anthropic" | "ollama";

/** COACH_PROVIDER=ollama runs the coach on a local model (docs/ARCHITECTURE.md); anything else is the Anthropic API. */
export function coachProvider(): Provider {
  return process.env.COACH_PROVIDER?.trim().toLowerCase() === "ollama" ? "ollama" : "anthropic";
}

export class LocalLlmError extends Error {
  name = "LocalLlmError";
}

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

export function coachModel(provider: Provider = coachProvider()): string {
  const fallback = provider === "ollama" ? DEFAULT_OLLAMA_MODEL : DEFAULT_MODEL;
  return process.env.COACH_MODEL?.trim() || fallback;
}

function assertApiKey() {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  // An unset key lets the SDK fall back to other credential sources (e.g. `ant auth login`);
  // a value that is not an Anthropic key is the .env.local placeholder.
  if (key !== undefined && key !== "" && !key.startsWith("sk-")) throw new NoApiKeyError();
}

/** Creates the app's LLM caller. Every successful call is logged to llm_calls. */
export function createLlm(
  db: Db,
  opts: { client?: Anthropic; model?: string; provider?: Provider; fetch?: typeof fetch } = {},
): Llm {
  const provider = opts.provider ?? coachProvider();
  if (provider === "ollama") return createOllamaLlm(db, opts);
  let client = opts.client;
  return async <T>(req: LlmRequest<T>): Promise<LlmResult<T>> => {
    if (!opts.client) assertApiKey();
    client ??= new Anthropic();
    const model = opts.model ?? coachModel(provider);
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

function logCall(db: Db, purpose: string, model: string, usage: TokenUsage, cost: number, latencyMs: number) {
  db.insert(llmCalls)
    .values({
      purpose,
      model,
      inputTokens: usage.input + usage.cacheWrite,
      outputTokens: usage.output,
      cachedTokens: usage.cacheRead,
      costUsd: cost,
      latencyMs,
    })
    .run();
}

interface OllamaChatResponse {
  model?: string;
  message?: { content?: string };
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
}

/**
 * Local provider: Ollama's /api/chat. Same prompt layout as the Anthropic path (playbook block first,
 * then the role instructions), schema-constrained replies, cost 0. Server-only like the rest.
 */
function createOllamaLlm(db: Db, opts: { model?: string; fetch?: typeof fetch }): Llm {
  const doFetch = opts.fetch ?? fetch;
  return async <T>(req: LlmRequest<T>): Promise<LlmResult<T>> => {
    const model = opts.model ?? coachModel("ollama");
    const host = (process.env.OLLAMA_HOST?.trim() || "http://localhost:11434").replace(/\/$/, "");
    // The whole playbook must fit: Ollama's default context (4k) would silently cut it off.
    const numCtx = Number(process.env.OLLAMA_NUM_CTX) || 40960;
    const started = Date.now();

    let res: Response;
    try {
      res = await doFetch(`${host}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          // Thinking is off by default for speed; OLLAMA_THINK=1 turns it on.
          think: process.env.OLLAMA_THINK === "1",
          keep_alive: "30m",
          ...(req.schema ? { format: z.toJSONSchema(req.schema) } : {}),
          options: { num_ctx: numCtx, temperature: 0 },
          messages: [
            { role: "system", content: `${playbookBlock()}\n\n${req.instructions}` },
            { role: "user", content: req.user },
          ],
        }),
      });
    } catch {
      throw new LocalLlmError(`Δεν βρέθηκε το Ollama στο ${host}. Άνοιξε την εφαρμογή Ollama και δοκίμασε ξανά.`);
    }
    const body = (await res.json().catch(() => ({}))) as OllamaChatResponse;
    if (!res.ok) {
      throw new LocalLlmError(body.error ?? `Το Ollama απάντησε με σφάλμα ${res.status} (μοντέλο ${model}).`);
    }

    const latencyMs = Date.now() - started;
    const usage: TokenUsage = {
      input: body.prompt_eval_count ?? 0,
      cacheWrite: 0,
      cacheRead: 0,
      output: body.eval_count ?? 0,
    };
    // A prompt that fills the whole context has been truncated: fail loudly instead of grading blind.
    if (usage.input >= numCtx - 16) {
      throw new LocalLlmError(`Το prompt γέμισε το context (${numCtx} tokens). Αύξησε το OLLAMA_NUM_CTX.`);
    }
    logCall(db, req.purpose, model, usage, 0, latencyMs);

    const text = (body.message?.content ?? "").trim();
    let parsed: T | null = null;
    if (req.schema) {
      try {
        parsed = req.schema.parse(JSON.parse(text)) as T;
      } catch {
        parsed = null; // gradeWithLlm retries once and then reports invalid_reply
      }
    }
    return { text, parsed, model, usage, costUsd: 0, latencyMs };
  };
}
