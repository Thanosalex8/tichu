import type { Metadata } from "next";
import Link from "next/link";
import { loadDrills } from "@/drills";

export const metadata: Metadata = { title: "Drills · Tichu 101" };

const TYPE_LABEL: Record<string, string> = {
  grand_tichu: "Grand Tichu",
  tichu: "Tichu",
  hand_eval: "Μέτρηση χεριού",
  passing: "Πάσα",
  wish: "Wish",
  play: "Επόμενη κίνηση",
  dragon_gift: "Dragon gift",
};

export default function DrillsPage() {
  const drills = loadDrills();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-muted hover:text-accent">
          ← Tichu 101
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Drills</h1>
        <p className="text-muted">Οι ασκήσεις βασίζονται στα λυμένα παραδείγματα του playbook.</p>
      </header>
      <ul className="flex flex-col gap-2">
        {drills.map((d) => (
          <li key={d.id}>
            <Link
              href={`/drills/${d.id}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 hover:border-accent"
            >
              <div className="flex flex-col">
                <span className="font-semibold">{d.question}</span>
                <span className="text-sm text-muted">
                  {TYPE_LABEL[d.type]} · {d.tag}
                </span>
              </div>
              <span className="font-mono text-xs text-muted">{d.id}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
