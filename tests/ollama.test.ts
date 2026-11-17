import { describe, expect, it } from "vitest";
import { z } from "zod";
import { coachModel, coachProvider, createLlm, LocalLlmError } from "@/ai/client";
import { openDb } from "@/db";
import { llmCalls } from "@/db/schema";

const schema = z.object({ answer: z.string() });

function fakeFetch(reply: object, status = 200) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return new Response(JSON.stringify(reply), { status });
  }) as typeof fetch;
  return { f, calls };
}

describe("ollama provider", () => {
  it("is chosen by COACH_PROVIDER and has its own default model", () => {
    const prev = { p: process.env.COACH_PROVIDER, m: process.env.COACH_MODEL };
    process.env.COACH_PROVIDER = "ollama";
    delete process.env.COACH_MODEL;
    expect(coachProvider()).toBe("ollama");
    expect(coachModel()).toBe("qwen3:32b");
    process.env.COACH_PROVIDER = prev.p ?? "";
    if (prev.m !== undefined) process.env.COACH_MODEL = prev.m;
    expect(coachProvider()).toBe("anthropic");
  });

  it("sends playbook first, a JSON schema and a big context; logs tokens at cost 0", async () => {
    const db = openDb(":memory:");
    const { f, calls } = fakeFetch({
      message: { content: '{"answer":"ok"}' },
      prompt_eval_count: 1234,
      eval_count: 56,
    });
    const llm = createLlm(db, { provider: "ollama", model: "qwen3:32b", fetch: f });
    const res = await llm({ purpose: "grader", instructions: "ROLE", user: "Q", schema });
    expect(res.parsed).toEqual({ answer: "ok" });
    expect(res.costUsd).toBe(0);
    const body = calls[0].body as { options: { num_ctx: number }; format: unknown; messages: { content: string }[] };
    expect(calls[0].url).toMatch(/\/api\/chat$/);
    expect(body.options.num_ctx).toBeGreaterThanOrEqual(32768);
    expect(body.format).toBeTruthy();
    expect(body.messages[0].content.startsWith("<playbook>")).toBe(true);
    expect(body.messages[0].content).toContain("ROLE");
    const rows = db.select().from(llmCalls).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ model: "qwen3:32b", inputTokens: 1234, outputTokens: 56, costUsd: 0 });
  });

  it("returns parsed null for a reply that breaks the schema", async () => {
    const { f } = fakeFetch({ message: { content: "not json" }, prompt_eval_count: 10, eval_count: 2 });
    const llm = createLlm(openDb(":memory:"), { provider: "ollama", fetch: f });
    const res = await llm({ purpose: "grader", instructions: "r", user: "q", schema });
    expect(res.parsed).toBeNull();
  });

  it("fails loudly when the prompt filled the context (truncated playbook)", async () => {
    const { f } = fakeFetch({ message: { content: "{}" }, prompt_eval_count: 40960, eval_count: 1 });
    const llm = createLlm(openDb(":memory:"), { provider: "ollama", fetch: f });
    await expect(llm({ purpose: "x", instructions: "r", user: "q" })).rejects.toBeInstanceOf(LocalLlmError);
  });

  it("explains when Ollama is not running", async () => {
    const f = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const llm = createLlm(openDb(":memory:"), { provider: "ollama", fetch: f });
    await expect(llm({ purpose: "x", instructions: "r", user: "q" })).rejects.toThrow(/Ollama/);
  });
});
