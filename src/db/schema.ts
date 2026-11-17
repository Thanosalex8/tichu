// Database schema, following the data model in docs/SPEC.md.
import { sql } from "drizzle-orm";
import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

const createdAt = () =>
  text("created_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  // Set by placement (CO-03); null until the user has done placement.
  level: text("level", { enum: ["beginner", "intermediate", "advanced"] }),
  createdAt: createdAt(),
});

export const drills = sqliteTable("drills", {
  // Text id so handmade drills keep stable ids across re-imports.
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  tag: text("tag").notNull(),
  difficulty: integer("difficulty").notNull(),
  stateJson: text("state_json", { mode: "json" }).notNull(),
  question: text("question").notNull(),
  expectedJson: text("expected_json", { mode: "json" }),
  source: text("source", { enum: ["handmade", "generated"] }).notNull(),
  playbookRefs: text("playbook_refs", { mode: "json" }).$type<string[]>(),
});

export const attempts = sqliteTable("attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  drillId: text("drill_id")
    .notNull()
    .references(() => drills.id),
  answerJson: text("answer_json", { mode: "json" }).notNull(),
  gradeJson: text("grade_json", { mode: "json" }),
  score: real("score"),
  mistakeType: text("mistake_type"),
  model: text("model"),
  createdAt: createdAt(),
});

export const mastery = sqliteTable(
  "mastery",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    tag: text("tag").notNull(),
    value: real("value").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.tag] })],
);

// Spaced repetition queue.
export const reviews = sqliteTable(
  "reviews",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    drillId: text("drill_id")
      .notNull()
      .references(() => drills.id),
    dueAt: text("due_at").notNull(),
    intervalDays: integer("interval_days").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.drillId] })],
);

export const chatMessages = sqliteTable("chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  createdAt: createdAt(),
});

export const llmCalls = sqliteTable("llm_calls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  purpose: text("purpose").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  cachedTokens: integer("cached_tokens").notNull().default(0),
  costUsd: real("cost_usd").notNull(),
  latencyMs: integer("latency_ms").notNull(),
  createdAt: createdAt(),
});
