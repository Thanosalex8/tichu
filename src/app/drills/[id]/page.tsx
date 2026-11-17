import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { type ClientDrill, DrillPlayer } from "@/components/DrillPlayer";
import { loadDrills } from "@/drills";

export const metadata: Metadata = { title: "Drill · Tichu 101" };

export function generateStaticParams() {
  return loadDrills().map((d) => ({ id: d.id }));
}

async function DrillContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const all = loadDrills();
  const index = all.findIndex((d) => d.id === id);
  if (index < 0) notFound();
  const d = all[index];

  // Only what the player needs: the expected answer and computed facts stay on the server.
  const drill: ClientDrill = {
    id: d.id,
    type: d.type,
    tag: d.tag,
    context: d.context,
    question: d.question,
    state: d.state,
    legalMoves: d.legalMoves,
    nextId: all[index + 1]?.id ?? null,
  };

  return (
    <>
      <title>{`${d.id} · Tichu 101`}</title>
      <span className="self-end font-mono text-xs text-muted">
        {d.id} · {d.tag}
      </span>
      <DrillPlayer key={d.id} drill={drill} />
    </>
  );
}

export default function DrillPage(props: PageProps<"/drills/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:py-12">
      <Link href="/drills" className="text-sm text-muted hover:text-accent">
        ← Όλα τα drills
      </Link>
      <Suspense fallback={<p className="text-muted">Φόρτωση άσκησης…</p>}>
        <DrillContent params={props.params} />
      </Suspense>
    </main>
  );
}
