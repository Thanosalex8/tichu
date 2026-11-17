import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The app reads the playbook at runtime from this single location (CLAUDE.md).
const PLAYBOOK_DIR = path.join(process.cwd(), ".claude", "skills", "tichu-playbook");

describe("playbook", () => {
  it("exists in its single location with SKILL.md and all references", () => {
    expect(fs.existsSync(path.join(PLAYBOOK_DIR, "SKILL.md"))).toBe(true);
    const refs = fs.readdirSync(path.join(PLAYBOOK_DIR, "references"));
    expect(refs.filter((f) => f.endsWith(".md"))).toHaveLength(9);
  });
});
