// Home page. The sections are placeholders until their milestones land (docs/MILESTONES.md).
const sections = [
  { title: "Placement", text: "10 σενάρια για να βρούμε το επίπεδό σου." },
  { title: "Drills", text: "Σύντομες ασκήσεις: Grand Tichu, Tichu, πάσα, παιχνίδι, endgame." },
  { title: "Hand review", text: "Βάλε ένα χέρι και δες S, C, W, M και πρόταση για call." },
  { title: "Coach", text: "Ρώτα τον AI coach. Απαντά μόνο με βάση το playbook." },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 py-12 sm:py-20">
      <header className="flex flex-col gap-3">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Tichu <span className="text-accent">101</span>
        </h1>
        <p className="max-w-xl text-lg text-muted">
          Προσωποποιημένη εκπαίδευση στο Tichu. Λύνεις ασκήσεις, ο AI coach σου εξηγεί το γιατί, και
          οι επόμενες ασκήσεις στοχεύουν στις αδυναμίες σου.
        </p>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2">
        {sections.map((s) => (
          <li key={s.title} className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{s.title}</h2>
              <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">
                Σύντομα
              </span>
            </div>
            <p className="mt-2 text-sm text-muted">{s.text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
