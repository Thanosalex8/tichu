// Eval runner (docs/EVAL.md): grades every case in evals/cases with the chosen model and writes a report.
//   npm run eval -- --model claude-opus-5-5
//   npm run eval -- --model qwen3:32b          (local, via Ollama)
// Options: --provider anthropic|ollama  --level beginner|intermediate|advanced  --only EV-GT-01,DEFENSE  --limit N  --dry
import fs from "node:fs";
import path from "node:path";
import { createLlm, type Llm, type LlmRequest, type Provider } from "../src/ai/client";
import { type Grade } from "../src/ai/grade-schema";
import { gradeWithLlm } from "../src/ai/grader";
import type { Level } from "../src/ai/prompts";
import { openDb } from "../src/db";
import { type PreparedDrill, prepareDrill } from "../src/drills";
import { stateForLlm } from "../src/drills/grade";
import { drillFileSchema } from "../src/drills/schema";
import { type CaseMetrics, type EvalCase, pct, scoreCase } from "./lib";

const ROOT = process.cwd();

/** Minimal .env.local loader (values are never printed). */
function loadEnv() {
  const f = path.join(ROOT, ".env.local");
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function loadCases(): EvalCase[] {
  const dir = path.join(ROOT, "evals", "cases");
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as EvalCase);
}

/** The case as the app would prepare it (legal moves, S/C/W/M, P). */
function prepare(c: EvalCase): PreparedDrill {
  const parsed = drillFileSchema.parse({
    id: c.id,
    type: c.type,
    tag: c.tag,
    difficulty: c.difficulty,
    source: "handmade",
    playbook_refs: c.expected.must_cite,
    context: c.context,
    question: c.question,
    state: c.state,
  });
  return prepareDrill(parsed);
}

interface Row {
  id: string;
  tag: string;
  type: string;
  source: string;
  expected: EvalCase["expected"];
  student: unknown;
  grade: Grade | null;
  error: string | null;
  metrics: CaseMetrics;
  input: number;
  cached: number;
  output: number;
  costUsd: number;
  latencyMs: number;
  calls: number;
}

async function runCase(c: EvalCase, llm: Llm, level: Level): Promise<Row> {
  const d = prepare(c);
  // For GT / Tichu the app's code decides; here the model must apply the thresholds itself,
  // so the engine's decision is withheld and only the numbers (P or S/C/W/M) are passed.
  const { decision: _decision, ...numbers } = d.computed;
  void _decision;
  const acc = { input: 0, cached: 0, output: 0, costUsd: 0, latencyMs: 0, calls: 0 };
  const counting: Llm = async <T,>(req: LlmRequest<T>) => {
    acc.calls++;
    const r = await llm(req);
    acc.input += r.usage.input + r.usage.cacheWrite;
    acc.cached += r.usage.cacheRead;
    acc.output += r.usage.output;
    acc.costUsd += r.costUsd;
    acc.latencyMs += r.latencyMs;
    return r;
  };
  let grade: Grade | null = null;
  let error: string | null = null;
  try {
    ({ grade } = await gradeWithLlm(counting, {
      tag: d.tag,
      state: stateForLlm(d),
      computed: numbers,
      question: d.question,
      answer: c.student_answer,
      legalLabels: d.type === "play" ? d.legalMoves.map((m) => m.label) : undefined,
      level,
    }));
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return {
    id: c.id,
    tag: c.tag,
    type: c.type,
    source: c.source,
    expected: c.expected,
    student: c.student_answer,
    grade,
    error,
    metrics: scoreCase(c, grade, grade !== null && acc.calls === 1),
    ...acc,
  };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function summarize(rows: Row[]) {
  const act = rows.filter((r) => r.metrics.actionAgreement !== null);
  const cit = rows.filter((r) => r.metrics.citationRecall !== null);
  return {
    n: rows.length,
    action: pct(act.filter((r) => r.metrics.actionAgreement).length, act.length),
    grading: pct(rows.filter((r) => r.metrics.gradingAgreement).length, rows.length),
    scoreOnly: pct(rows.filter((r) => r.metrics.scoreAgreement).length, rows.length),
    mistakeOnly: pct(rows.filter((r) => r.metrics.mistakeAgreement).length, rows.length),
    citation: cit.length ? `${(100 * mean(cit.map((r) => r.metrics.citationRecall ?? 0))).toFixed(0)}%` : "—",
    coverage: pct(rows.filter((r) => r.metrics.coverageHonesty).length, rows.length),
    schema: pct(rows.filter((r) => r.metrics.schemaFirstTry).length, rows.length),
    inTok: Math.round(mean(rows.map((r) => r.input))),
    cachedTok: Math.round(mean(rows.map((r) => r.cached))),
    outTok: Math.round(mean(rows.map((r) => r.output))),
    cost: mean(rows.map((r) => r.costUsd)),
    totalCost: rows.reduce((a, r) => a + r.costUsd, 0),
    latency: mean(rows.map((r) => r.latencyMs)) / 1000,
  };
}

function report(model: string, provider: Provider, level: Level, rows: Row[]): string {
  const all = summarize(rows);
  const line = (name: string, s: ReturnType<typeof summarize>) =>
    `| ${name} | ${s.n} | ${s.action} | ${s.grading} (score ${s.scoreOnly}, mistake ${s.mistakeOnly}) | ${s.citation} | ${s.coverage} | ${s.schema} | ${s.inTok}/${s.cachedTok}/${s.outTok} | $${s.cost.toFixed(4)} | ${s.latency.toFixed(1)}s |`;
  const head =
    "| | Cases | Action agreement | Grading agreement | Citation recall | Coverage honesty | Schema 1st try | Tokens in/cached/out (avg) | $ / case | Latency |\n|---|---|---|---|---|---|---|---|---|---|";
  const tags = [...new Set(rows.map((r) => r.tag))].sort();
  const fails = rows.filter(
    (r) => r.error || r.metrics.actionAgreement === false || !r.metrics.gradingAgreement || !r.metrics.coverageHonesty,
  );
  const out: string[] = [];
  out.push(
    `# Eval report — ${model}`,
    "",
    `- Provider: ${provider}`,
    `- Level: ${level}`,
    `- Date: ${new Date().toISOString()}`,
    `- Cases: ${rows.length}`,
    `- Total cost: $${all.totalCost.toFixed(4)}`,
    "",
  );
  out.push(`**Action agreement: ${all.action}** (target for Opus: ≥ 90%)`, "", "## Overall", "", head, line("all", all), "", "## By tag", "", head);
  for (const t of tags) out.push(line(t, summarize(rows.filter((r) => r.tag === t))));
  out.push("", `## Failures (${fails.length})`, "");
  for (const r of fails) {
    out.push(
      `### ${r.id} · ${r.tag}`,
      `- Student answered: \`${JSON.stringify(r.student)}\``,
      `- Expected: **${r.expected.best_action}** (acceptable: ${r.expected.acceptable_actions.join(", ") || "—"}; mistake: ${r.expected.mistake_type}; covered: ${r.expected.covered_by_playbook}; cite: ${r.expected.must_cite.join(", ") || "—"})`,
    );
    if (r.error) out.push(`- Model error: ${r.error}`);
    else if (r.grade)
      out.push(
        `- Model: **${r.grade.best_action}** (score ${r.grade.score}; mistake: ${r.grade.mistake_type}; covered: ${r.grade.covered_by_playbook}; rules: ${r.grade.rules_applied.join(", ") || "—"})`,
        `- Model explanation: ${r.grade.explanation}`,
      );
    if (r.metrics.possibleAmbiguity)
      out.push(
        "- ⚠️ **Possible playbook ambiguity**: the model cited every expected rule but concluded differently. Check the playbook before changing prompts.",
      );
    if (/heuristic/i.test(r.source)) out.push("- ℹ️ This case rests on a `[ΕΥΡΕΤΙΚΟ]` rule, so disagreement may be legitimate.");
    out.push("");
  }
  return out.join("\n");
}

async function main() {
  loadEnv();
  const level = (arg("level") ?? "intermediate") as Level;
  const model = arg("model") ?? process.env.COACH_MODEL ?? "claude-opus-5-5";
  const provider = (arg("provider") ?? (model.startsWith("claude") ? "anthropic" : "ollama")) as Provider;
  let cases = loadCases();
  const only = arg("only")?.split(",");
  if (only) cases = cases.filter((c) => only.includes(c.id) || only.includes(c.tag));
  const limit = Number(arg("limit"));
  if (limit > 0) cases = cases.slice(0, limit);

  const rescore = arg("rescore");
  if (rescore) {
    // Recompute the metrics of an existing report with the current scoring code, without calling a model.
    const old = JSON.parse(fs.readFileSync(path.resolve(rescore), "utf8")) as { model: string; provider: Provider; level: Level; rows: Row[] };
    const byId = new Map(loadCases().map((c) => [c.id, c]));
    // Expected answers and source come from the current case files, so case fixes show in the report.
    const rows = old.rows.map((r) => {
      const c = byId.get(r.id)!;
      return { ...r, expected: c.expected, source: c.source, metrics: scoreCase(c, r.grade, r.metrics.schemaFirstTry) };
    });
    const base = path.resolve(rescore).replace(/\.json$/, "");
    fs.writeFileSync(`${base}.md`, report(old.model, old.provider, old.level, rows));
    fs.writeFileSync(`${base}.json`, JSON.stringify({ ...old, summary: summarize(rows), rows }, null, 2));
    console.log(`Rescored ${rows.length} rows. Action agreement: ${summarize(rows).action}`);
    return;
  }

  const dry = process.argv.includes("--dry");
  console.log(`${cases.length} cases · ${provider} · ${model} · level ${level}${dry ? " · DRY RUN" : ""}`);
  if (dry) {
    for (const c of cases) prepare(c); // validates every case against the app's schema and engine
    console.log("All cases valid. No model calls made.");
    return;
  }

  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (provider === "anthropic" && key && !key.startsWith("sk-")) {
    console.error("Δεν έχει οριστεί πραγματικό ANTHROPIC_API_KEY στο .env.local. Δεν έτρεξε κανένα case.");
    process.exit(1);
  }
  const llm = createLlm(openDb(":memory:"), { provider, model });
  const rows: Row[] = [];
  for (const c of cases) {
    const r = await runCase(c, llm, level);
    rows.push(r);
    const mark = r.error ? "ERR" : r.metrics.actionAgreement === false || !r.metrics.gradingAgreement ? "✗" : "✓";
    console.log(`${mark} ${c.id} ${r.error ?? r.grade?.best_action} (${(r.latencyMs / 1000).toFixed(1)}s, $${r.costUsd.toFixed(4)})`);
  }

  const md = report(model, provider, level, rows);
  const dir = path.join(ROOT, "evals", "reports");
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "").replace("T", "-");
  const base = path.join(dir, `${stamp}-${model.replace(/[^A-Za-z0-9.]+/g, "_")}`);
  fs.writeFileSync(`${base}.md`, md);
  fs.writeFileSync(`${base}.json`, JSON.stringify({ model, provider, level, summary: summarize(rows), rows }, null, 2));
  console.log(`\nReport: ${path.relative(ROOT, base)}.md`);
  console.log(`Action agreement: ${summarize(rows).action}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
