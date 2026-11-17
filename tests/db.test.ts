import { describe, expect, it } from "vitest";
import { DEFAULT_USER_ID, ensureDefaultUser, openDb } from "@/db";
import { users } from "@/db/schema";

describe("database", () => {
  it("applies migrations and creates the default local user", () => {
    const db = openDb(":memory:");
    const all = db.select().from(users).all();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(DEFAULT_USER_ID);
    expect(all[0].level).toBeNull();
  });

  it("does not duplicate the default user", () => {
    const db = openDb(":memory:");
    ensureDefaultUser(db);
    ensureDefaultUser(db);
    expect(db.select().from(users).all()).toHaveLength(1);
  });
});
