// CO-05 grading JSON (playbook 08-coaching.md), validated with zod (CLAUDE.md rule 5).
import { z } from "zod";

export const MISTAKE_TYPES = [
  "none",
  "overcall",
  "undercall",
  "wasted_control",
  "broke_combo",
  "hurt_partner",
  "helped_opponent",
  "wrong_target",
  "miscount",
  "other",
] as const;

export const gradeSchema = z.object({
  correct: z.boolean(),
  // No min/max here: structured outputs keep the schema simple; normalizeGrade() clamps the score.
  score: z.number(),
  user_action: z.string(),
  best_action: z.string(),
  acceptable_actions: z.array(z.string()),
  rules_applied: z.array(z.string()),
  computed: z.object({
    S: z.number().nullable(),
    C: z.number().nullable(),
    W: z.number().nullable(),
    M: z.number().nullable(),
    P: z.number().nullable(),
  }),
  explanation: z.string(),
  topic_tags: z.array(z.string()),
  mistake_type: z.enum(MISTAKE_TYPES),
  covered_by_playbook: z.boolean(),
});

export type Grade = z.infer<typeof gradeSchema>;
