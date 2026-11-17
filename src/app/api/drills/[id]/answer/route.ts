// POST /api/drills/:id/answer — grades an answer and stores the attempt.
import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { createLlm } from "@/ai/client";
import { GraderUnavailableError } from "@/ai/grader";
import type { Level } from "@/ai/prompts";
import { DEFAULT_USER_ID, getDb } from "@/db";
import { attempts, drills, users } from "@/db/schema";
import { getDrill, type PreparedDrill } from "@/drills";
import { AnswerError, gradeAnswer } from "@/drills/grade";

function upsertDrill(db: ReturnType<typeof getDb>, d: PreparedDrill) {
  const row = {
    id: d.id,
    type: d.type,
    tag: d.tag,
    difficulty: d.difficulty,
    stateJson: d.state,
    question: d.question,
    expectedJson: d.expected ?? null,
    source: d.source,
    playbookRefs: d.playbook_refs,
  };
  db.insert(drills).values(row).onConflictDoUpdate({ target: drills.id, set: row }).run();
}

export async function POST(req: NextRequest, ctx: RouteContext<"/api/drills/[id]/answer">) {
  const { id } = await ctx.params;
  const drill = getDrill(id);
  if (!drill) return Response.json({ error: "Δεν βρέθηκε η άσκηση." }, { status: 404 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Μη έγκυρο JSON." }, { status: 400 });
  }

  const db = getDb();
  const user = db.select().from(users).where(eq(users.id, DEFAULT_USER_ID)).get();
  // Until placement (M4) sets a level, explanations use the beginner level (CO-03).
  const level: Level = (user?.level as Level | null) ?? "beginner";

  try {
    const outcome = await gradeAnswer(drill, body, { llm: createLlm(db), level });
    upsertDrill(db, drill);
    db.insert(attempts)
      .values({
        userId: DEFAULT_USER_ID,
        drillId: drill.id,
        answerJson: outcome.answer,
        gradeJson: outcome.grade,
        score: outcome.grade.score,
        mistakeType: outcome.grade.mistake_type,
        model: outcome.model,
      })
      .run();
    return Response.json({ grade: outcome.grade, source: outcome.source, coach: outcome.model !== null });
  } catch (e) {
    if (e instanceof AnswerError) return Response.json({ error: e.message }, { status: 400 });
    if (e instanceof GraderUnavailableError) {
      console.error(`[answer] grader unavailable (${e.kind}):`, e.message);
      const messages: Record<typeof e.kind, string> = {
        no_key: "Ο coach δεν είναι διαθέσιμος: λείπει το ANTHROPIC_API_KEY στο .env.local.",
        auth: "Ο coach δεν είναι διαθέσιμος: το API key δεν έγινε δεκτό.",
        bad_request: "Ο coach δεν είναι διαθέσιμος: το αίτημα προς το API απορρίφθηκε (δες το log του server).",
        invalid_reply: "Ο coach δεν έδωσε έγκυρη βαθμολογία. Δοκίμασε ξανά.",
        other: "Ο coach δεν απάντησε. Δοκίμασε ξανά σε λίγο.",
      };
      return Response.json({ error: messages[e.kind] }, { status: 503 });
    }
    console.error("[answer] unexpected error", e);
    return Response.json({ error: "Κάτι πήγε στραβά στη βαθμολόγηση." }, { status: 500 });
  }
}
