// Minimal Markdown renderer for the playbook pages (headings, paragraphs, lists, tables, quotes, code).
// The playbook files are our own, so we only support the subset they use. No raw HTML is rendered.
import type { ReactNode } from "react";

function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let i = key;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("`")) {
      out.push(
        <code key={i++} className="rounded bg-background px-1 py-0.5 font-mono text-[0.85em]">
          {t.slice(1, -1)}
        </code>,
      );
    } else if (t.startsWith("**")) {
      out.push(<strong key={i++}>{inline(t.slice(2, -2), i * 100)}</strong>);
    } else {
      out.push(<em key={i++}>{t.slice(1, -1)}</em>);
    }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Item = { text: string; children: Item[] };

function listTree(lines: string[]): { ordered: boolean; items: Item[] } {
  const ordered = /^\d+\.\s/.test(lines[0].trimStart());
  const items: Item[] = [];
  for (const line of lines) {
    const indent = line.length - line.trimStart().length;
    const text = line.trimStart().replace(/^([-*]|\d+\.)\s+/, "");
    if (indent >= 2 && items.length > 0) items[items.length - 1].children.push({ text, children: [] });
    else items.push({ text, children: [] });
  }
  return { ordered, items };
}

function List({ ordered, items }: { ordered: boolean; items: Item[] }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`${ordered ? "list-decimal" : "list-disc"} flex flex-col gap-1 pl-6`}>
      {items.map((it, i) => (
        <li key={i}>
          {inline(it.text)}
          {it.children.length > 0 && (
            <ul className="mt-1 flex list-[circle] flex-col gap-1 pl-6">
              {it.children.map((c, j) => (
                <li key={j}>{inline(c.text)}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </Tag>
  );
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  const isList = (l: string) => /^\s*([-*]|\d+\.)\s+/.test(l);

  while (i < lines.length) {
    const line = lines[i];
    const k = blocks.length;
    if (!line.trim() || /^-{3,}$/.test(line.trim())) {
      i++;
    } else if (line.startsWith("```")) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) body.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={k} className="overflow-x-auto rounded-lg bg-background p-3 font-mono text-sm">
          {body.join("\n")}
        </pre>,
      );
    } else if (/^#{1,4}\s/.test(line)) {
      const level = line.match(/^#+/)![0].length;
      const text = inline(line.replace(/^#+\s+/, ""));
      const cls = ["", "text-3xl font-bold", "mt-6 text-2xl font-bold", "mt-4 text-lg font-semibold", "font-semibold"][level];
      const H = (`h${Math.min(level, 4)}` as "h1" | "h2" | "h3" | "h4");
      blocks.push(
        <H key={k} className={cls}>
          {text}
        </H>,
      );
      i++;
    } else if (line.trimStart().startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith("|")) rows.push(lines[i++]);
      const [head, , ...body] = rows;
      blocks.push(
        <div key={k} className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {cells(head).map((c, j) => (
                  <th key={j} className="border border-border bg-background px-2 py-1 text-left">
                    {inline(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>
                  {cells(r).map((c, j) => (
                    <td key={j} className="border border-border px-2 py-1 align-top">
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (line.startsWith(">")) {
      const body: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) body.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(
        <blockquote key={k} className="flex flex-col gap-2 border-l-4 border-accent pl-4 text-muted">
          <Markdown source={body.join("\n")} />
        </blockquote>,
      );
    } else if (isList(line)) {
      const body: string[] = [];
      while (i < lines.length && lines[i].trim() && isList(lines[i])) body.push(lines[i++]);
      blocks.push(<List key={k} {...listTree(body)} />);
    } else {
      const body: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s|```|>|\s*\|)/.test(lines[i]) &&
        !isList(lines[i])
      )
        body.push(lines[i++]);
      blocks.push(
        <p key={k}>
          {body.flatMap((b, j) => (j === 0 ? inline(b, j * 1000) : [<br key={`br${j}`} />, ...inline(b, j * 1000)]))}
        </p>,
      );
    }
  }
  return <>{blocks}</>;
}
