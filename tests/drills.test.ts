import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { createLlm, type Llm, type LlmRequest, type LlmResult } from "@/ai/client";
import type { Grade } from "@/ai/grade-schema";
import { checkGrade, GraderUnavailableError } from "@/ai/grader";
import { playbookBlock } from "@/ai/playbook";
import { costUsd } from "@/ai/pricing";
import { openDb } from "@/db";
import { llmCalls } from "@/db/schema";
import { getDrill, loadDrills } from "@/drills";
import { AnswerError, gradeAnswer } from "@/drills/grade";

const drill = (id: string) => {
  const d = getDrill(id);
  if (!d) throw new Error(`missing drill ${id}`);
  return d;
};

const usage = { input: 10, cacheWrite: 0, cacheRead: 0, output: 5 };

/** Fake LLM: returns the given replies in order (text or parsed object), recording requests. */
function fakeLlm(replies: (string | object | Error)[]) {
  const requests: LlmRequest<unknown>[] = [];
  const llm = (async (req: LlmRequest<unknown>): Promise<LlmResult<unknown>> => {
    requests.push(req);
    const r = replies.shift();
    if (r === undefined) throw new Error("no more replies");
    if (r instanceof Error) throw r;
    return {
      text: typeof r === "string" ? r : JSON.stringify(r),
      parsed: typeof r === "string" ? null : r,
      model: "test-model",
      usage,
      costUsd: 0,
      latencyMs: 1,
    };
  }) as Llm;
  return { llm, requests };
}

const grade = (over: Partial<Grade>): Grade => ({
  correct: true,
  score: 1,
  user_action: "",
  best_action: "single Q",
  acceptable_actions: [],
  rules_applied: ["FL-02"],
  computed: { S: null, C: null, W: null, M: null, P: null },
  explanation: "Εξήγηση.",
  topic_tags: ["PARTNER_SUPPORT"],
  mistake_type: "none",
  covered_by_playbook: true,
  ...over,
});

describe("handmade drills", () => {
  it("loads EX-01..EX-14 plus the hand evaluation drills", () => {
    const ids = loadDrills().map((d) => d.id);
    for (let i = 1; i <= 14; i++) expect(ids).toContain(`EX-${String(i).padStart(2, "0")}`);
    expect(ids).toEqual(expect.arrayContaining(["HE-EX-04", "HE-EX-05"]));
  });

  it("computes the call decisions with the engine", () => {
    expect(drill("EX-01").computed).toMatchObject({ P: 8.5, decision: { call: true } });
    expect(drill("EX-02").computed.decision?.call).toBe(false);
    expect(drill("EX-04").computed).toMatchObject({ M: 1.5, decision: { call: true } });
  });

  it("lists the legal moves for play drills", () => {
    expect(drill("EX-09").legalMoves.map((m) => m.label)).toEqual(["bomb 6 6 6 6", "pass"]);
    expect(drill("EX-10").legalMoves.map((m) => m.label)).toEqual(["single Q", "single A", "pass"]);
    expect(drill("EX-12").legalMoves.map((m) => m.label)).toContain("pair 8 8");
    // Every playbook answer for play drills is a legal move.
    for (const d of loadDrills().filter((x) => x.type === "play")) {
      const labels = d.legalMoves.map((m) => m.label);
      expect(labels).toContain(d.expected!.best_action);
      for (const a of d.expected!.acceptable_actions) expect(labels).toContain(a);
    }
  });
});

describe("deterministic grading (GT / Tichu / HAND_EVAL)", () => {
  it("scores in code and asks the LLM only for the explanation", async () => {
    const { llm, requests } = fakeLlm(["Απόφαση: Grand Tichu. Γιατί: P = 8.5 (GT-01, GT-02)."]);
    const out = await gradeAnswer(drill("EX-01"), { call: false }, { llm, level: "beginner" });
    expect(out.source).toBe("engine");
    expect(out.grade).toMatchObject({ correct: false, score: 0, mistake_type: "undercall", best_action: "call" });
    expect(out.grade.computed.P).toBe(8.5);
    expect(out.grade.explanation).toContain("GT-01");
    expect(requests).toHaveLength(1);
    expect(requests[0].purpose).toBe("explain");
    expect(requests[0].instructions).toContain("Αρχάριος");
  });

  it("marks an overcall", async () => {
    const { llm } = fakeLlm(["ok"]);
    const out = await gradeAnswer(drill("EX-02"), { call: true }, { llm, level: "beginner" });
    expect(out.grade.mistake_type).toBe("overcall");
  });

  it("falls back to the computed facts when the coach is unavailable", async () => {
    const { llm } = fakeLlm([new Error("no key")]);
    const out = await gradeAnswer(drill("EX-04"), { call: true }, { llm, level: "beginner" });
    expect(out.grade.correct).toBe(true);
    expect(out.model).toBeNull();
    expect(out.grade.explanation).toContain("M = 1.5");
  });

  it("grades hand evaluation exactly", async () => {
    const { llm } = fakeLlm(["ok", "ok"]);
    const ok = await gradeAnswer(drill("HE-EX-04"), { S: 6, C: 2.5, W: 2, M: 1.5 }, { llm, level: "beginner" });
    expect(ok.grade.score).toBe(1);
    const bad = await gradeAnswer(drill("HE-EX-04"), { S: 6, C: 1.5, W: 3, M: -0.5 }, { llm, level: "beginner" });
    expect(bad.grade).toMatchObject({ score: 0, mistake_type: "miscount" });
  });

  it("rejects malformed answers", async () => {
    const { llm } = fakeLlm([]);
    await expect(gradeAnswer(drill("EX-01"), { call: "yes" }, { llm, level: "beginner" })).rejects.toThrow(AnswerError);
    await expect(
      gradeAnswer(drill("EX-06"), { left: 0, partner: 0, right: 1 }, { llm, level: "beginner" }),
    ).rejects.toThrow(AnswerError);
  });
});

describe("LLM grading (CO-05)", () => {
  it("sends the drill to the grader and scores play moves by label", async () => {
    const { llm, requests } = fakeLlm([grade({ best_action: "single Q", acceptable_actions: ["single A"] })]);
    const d = drill("EX-10");
    const aIndex = d.legalMoves.findIndex((m) => m.label === "single A");
    const out = await gradeAnswer(d, { move: aIndex }, { llm, level: "intermediate" });
    expect(out.source).toBe("llm");
    expect(out.grade).toMatchObject({ user_action: "single A", score: 0.5, correct: false });
    expect(requests[0].purpose).toBe("grader");
    expect(requests[0].user).toContain('"legal_moves":["single Q","single A","pass"]');
    expect(requests[0].user).not.toContain("expected");
  });

  it("retries once after an invalid reply", async () => {
    const { llm, requests } = fakeLlm(["not json", grade({ best_action: "pair 8 8" })]);
    const d = drill("EX-12");
    const out = await gradeAnswer(d, { move: d.legalMoves.findIndex((m) => m.label === "pair 8 8") }, { llm, level: "beginner" });
    expect(requests).toHaveLength(2);
    expect(out.grade.score).toBe(1);
  });

  it("gives up after two invalid replies", async () => {
    const { llm } = fakeLlm([grade({ best_action: "single 2" }), grade({ best_action: "single 2" })]);
    await expect(gradeAnswer(drill("EX-12"), { move: 0 }, { llm, level: "beginner" })).rejects.toThrow(
      GraderUnavailableError,
    );
  });

  it("caps the score when the case is not covered by the playbook", async () => {
    const { llm } = fakeLlm([grade({ best_action: "wish 7", covered_by_playbook: false, score: 1 })]);
    const out = await gradeAnswer(drill("EX-07"), { wish: 7 }, { llm, level: "beginner" });
    expect(out.grade.score).toBe(0.5);
  });

  it("only accepts best/acceptable actions from the legal moves", () => {
    expect(checkGrade(grade({ best_action: "single K" }), ["single Q", "pass"])).toMatch(/not in legal_moves/);
    expect(checkGrade(grade({ best_action: "single Q" }), ["single Q", "pass"])).toBeNull();
  });
});

describe("LLM client", () => {
  it("caches the playbook block first and logs every call with its cost", async () => {
    const db = openDb(":memory:");
    let sent: Record<string, unknown> | undefined;
    const fakeClient = {
      beta: {
        messages: {
          parse: async (params: Record<string, unknown>) => {
            sent = params;
            return {
              model: "claude-opus-5-5",
              stop_reason: "end_turn",
              content: [{ type: "text", text: "Γεια" }],
              parsed_output: null,
              usage: {
                input_tokens: 100,
                cache_creation_input_tokens: 20000,
                cache_read_input_tokens: 0,
                output_tokens: 300,
              },
            };
          },
        },
      },
    } as unknown as Anthropic;
    const llm = createLlm(db, { client: fakeClient, model: "claude-opus-5-5" });
    const res = await llm({ purpose: "explain", instructions: "οδηγίες", user: "ερώτηση" });
    expect(res.text).toBe("Γεια");

    const system = sent!.system as { text: string; cache_control?: unknown }[];
    expect(system[0].text).toBe(playbookBlock());
    expect(system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(system[1].text).toBe("οδηγίες");

    const rows = db.select().from(llmCalls).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ purpose: "explain", model: "claude-opus-5-5", inputTokens: 20100, outputTokens: 300 });
    expect(rows[0].costUsd).toBeCloseTo(costUsd("claude-opus-5-5", { input: 100, cacheWrite: 20000, cacheRead: 0, output: 300 })!);
  });
});

describe("what the LLM sees", () => {
  it("every LLM-graded drill sends the situation and the seat legend", async () => {
    for (const d of loadDrills().filter((x) => !["grand_tichu", "tichu", "hand_eval"].includes(x.type))) {
      const { llm, requests } = fakeLlm([new Error("stop")]);
      const answers: Record<string, unknown> = {
        passing: { left: 0, partner: 1, right: 2 },
        wish: { wish: 7 },
        play: { move: 0 },
        dragon_gift: { to: "left" },
      };
      await expect(gradeAnswer(d, answers[d.type], { llm, level: "beginner" })).rejects.toThrow();
      expect(requests[0].user).toContain(JSON.stringify(d.context));
      expect(requests[0].user).toContain("αριστερός αντίπαλος");
      expect(requests[0].user).toContain("δεξιός αντίπαλος");
    }
  });

  it("does not retry when the API key is missing", async () => {
    const noKey = Object.assign(new Error("no key"), { name: "NoApiKeyError" });
    const { llm, requests } = fakeLlm([noKey, grade({})]);
    await expect(gradeAnswer(drill("EX-12"), { move: 0 }, { llm, level: "beginner" })).rejects.toMatchObject({
      kind: "no_key",
    });
    expect(requests).toHaveLength(1);
  });
});
