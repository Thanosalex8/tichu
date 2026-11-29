// Loads the playbook at runtime from its single location (CLAUDE.md rule 4: never copied into code).
import fs from "node:fs";
import path from "node:path";

export const PLAYBOOK_DIR = path.join(process.cwd(), ".claude", "skills", "tichu-playbook");

let cached: string | undefined;

/**
 * The full playbook as one block: SKILL.md, then every reference file in name order.
 * Always the whole playbook so the cached prompt prefix stays identical (docs/ARCHITECTURE.md).
 */
export function playbookBlock(): string {
  if (cached) return cached;
  const refsDir = path.join(PLAYBOOK_DIR, "references");
  const refs = fs
    .readdirSync(refsDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => fs.readFileSync(path.join(refsDir, f), "utf8"));
  const skill = fs.readFileSync(path.join(PLAYBOOK_DIR, "SKILL.md"), "utf8");
  const block = `<playbook>\n${[skill, ...refs].join("\n\n")}\n</playbook>`;
  cached = block;
  return block;
}

export type PlaybookChapter = { slug: string; title: string; markdown: string };

/** The reference files as readable chapters for the /playbook pages (read from the same single location). */
export function playbookChapters(): PlaybookChapter[] {
  const refsDir = path.join(PLAYBOOK_DIR, "references");
  return fs
    .readdirSync(refsDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => {
      const markdown = fs.readFileSync(path.join(refsDir, f), "utf8");
      const heading = markdown.match(/^#\s+(.+)$/m)?.[1] ?? f;
      return { slug: f.replace(/\.md$/, ""), title: heading.trim(), markdown };
    });
}
