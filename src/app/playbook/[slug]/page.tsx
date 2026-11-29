import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { playbookChapters } from "@/ai/playbook";
import { Markdown } from "@/components/Markdown";

export const metadata: Metadata = { title: "Στρατηγική · Tichu" };

export function generateStaticParams() {
  return playbookChapters().map((c) => ({ slug: c.slug }));
}

async function Chapter({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = playbookChapters();
  const index = all.findIndex((c) => c.slug === slug);
  if (index < 0) notFound();
  const prev = all[index - 1];
  const next = all[index + 1];
  return (
    <>
      <title>{`${all[index].title} · Tichu`}</title>
      <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 leading-relaxed sm:p-8">
        <Markdown source={all[index].markdown} />
      </article>
      <nav className="flex justify-between gap-3 text-sm">
        {prev ? (
          <Link href={`/playbook/${prev.slug}`} className="btn-secondary">
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/playbook/${next.slug}`} className="btn-secondary">
            {next.title} →
          </Link>
        ) : (
          <Link href="/drills" className="btn-primary">
            Εξάσκηση →
          </Link>
        )}
      </nav>
    </>
  );
}

export default function ChapterPage(props: PageProps<"/playbook/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <Link href="/playbook" className="text-sm text-muted hover:text-accent">
        ← Όλα τα κεφάλαια
      </Link>
      <Suspense fallback={<p className="text-muted">Φόρτωση…</p>}>
        <Chapter params={props.params} />
      </Suspense>
    </main>
  );
}
