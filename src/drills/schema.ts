// Drill file format and answer formats (docs/SPEC.md: drills, state_json).
import { z } from "zod";

export const DRILL_TYPES = [
  "grand_tichu",
  "tichu",
  "hand_eval",
  "passing",
  "wish",
  "play",
  "dragon_gift",
] as const;
export type DrillType = (typeof DRILL_TYPES)[number];

const callSchema = z.enum(["tichu", "grand"]).nullable();
const seatRecord = <T extends z.ZodType>(v: T) =>
  z.object({ "0": v, "1": v, "2": v, "3": v });

export const comboJsonSchema = z.object({
  type: z.string(),
  cards: z.array(z.string()),
});
export type ComboJson = z.infer<typeof comboJsonSchema>;

/** state_json (docs/SPEC.md). Seats: 0 = you, 1 = right opponent, 2 = partner, 3 = left opponent. */
export const stateSchema = z.object({
  phase: z.enum(["grand_tichu", "pass", "tichu", "play"]),
  hand: z.array(z.string()),
  seat: z.literal(0),
  calls: seatRecord(callSchema),
  cards_left: seatRecord(z.number().int().min(0)).nullable(),
  played: z.array(z.string()),
  current_trick: z.object({ by: z.number().int().min(0).max(3), combo: comboJsonSchema }).nullable(),
  passed: z.object({ left: z.string(), partner: z.string(), right: z.string() }).nullable(),
  score: z.object({ us: z.number(), them: z.number() }),
  wish: z.number().int().min(2).max(14).nullable().optional(),
});
export type DrillState = z.infer<typeof stateSchema>;

export const drillFileSchema = z.object({
  id: z.string(),
  type: z.enum(DRILL_TYPES),
  tag: z.string(),
  difficulty: z.number().int().min(1).max(3),
  source: z.enum(["handmade", "generated"]),
  playbook_refs: z.array(z.string()),
  context: z.string(),
  question: z.string(),
  state: stateSchema,
  /** Reference answer from the playbook example (used by the eval set, not sent to the grader). */
  expected: z
    .object({
      best_action: z.string(),
      acceptable_actions: z.array(z.string()),
      must_cite: z.array(z.string()),
    })
    .optional(),
});
export type DrillFile = z.infer<typeof drillFileSchema>;

export const answerSchemas = {
  grand_tichu: z.object({ call: z.boolean() }),
  tichu: z.object({ call: z.boolean() }),
  hand_eval: z.object({ S: z.number(), C: z.number(), W: z.number(), M: z.number() }),
  passing: z.object({ left: z.number().int(), partner: z.number().int(), right: z.number().int() }),
  wish: z.object({ wish: z.union([z.number().int().min(2).max(14), z.literal("none")]) }),
  play: z.object({ move: z.number().int().min(0) }),
  dragon_gift: z.object({ to: z.enum(["left", "right"]) }),
} satisfies Record<DrillType, z.ZodType>;

export type Answer = { [K in DrillType]: z.infer<(typeof answerSchemas)[K]> };
