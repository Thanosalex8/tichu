import type { Metadata } from "next";
import Link from "next/link";
import { playbookChapters } from "@/ai/playbook";

export const metadata: Metadata = { title: "Στρατηγική · Tichu" };

export default function PlaybookPage() {
  const chapters = playbookChapters();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-muted hover:text-accent">
          ← Tichu
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Στρατηγική (playbook)</h1>
        <p className="text-muted">
          Βήμα 2 από 3. Κάθε κανόνας έχει ένα ID (π.χ. <code className="font-mono">TC-03</code>). Τα ίδια IDs
          βλέπεις στις εξηγήσεις του coach στα drills.
        </p>
      </header>
      <ol className="flex flex-col gap-2">
        {chapters.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/playbook/${c.slug}`}
              className="block rounded-xl border border-border bg-card p-4 font-semibold hover:border-accent"
            >
              {c.title}
            </Link>
          </li>
        ))}
      </ol>
      <Link href="/drills" className="btn-primary self-start">
        Βήμα 3: Εξάσκηση →
      </Link>
    </main>
  );
}
