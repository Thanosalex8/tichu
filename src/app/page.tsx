// Home page: the "zero to hero" path. Rules (static rule book) → strategy (playbook) → practice (drills).
import Link from "next/link";

type Step = {
  n: number;
  title: string;
  text: string;
  href: string;
  cta: string;
  // The rule book is a static file in public/, so it needs a plain <a> (no client-side navigation).
  staticFile?: boolean;
};

const steps: Step[] = [
  {
    n: 1,
    title: "Κανόνες",
    text: "Ο οδηγός κανόνων για όποιον δεν έχει ξαναπαίξει: τράπουλα, συνδυασμοί, ειδικές κάρτες, πόντοι. Εκτυπώνεται και ως PDF.",
    href: "/rulebook/index.html",
    cta: "Διάβασε τους κανόνες",
    staticFile: true,
  },
  {
    n: 2,
    title: "Στρατηγική",
    text: "Το playbook: πώς μετράς ένα χέρι, πότε δηλώνεις Tichu, πάσα, lead, άμυνα και endgame. Από αυτό μαθαίνει και ο AI coach.",
    href: "/playbook",
    cta: "Άνοιξε το playbook",
  },
  {
    n: 3,
    title: "Εξάσκηση",
    text: "Σύντομες ασκήσεις (drills): Grand Tichu, Tichu, πάσα, παιχνίδι, endgame. Ο coach σου εξηγεί το γιατί.",
    href: "/drills",
    cta: "Ξεκίνα τα drills",
  },
];

const later = [
  { title: "Placement", text: "10 σενάρια για να βρούμε το επίπεδό σου." },
  { title: "Hand review", text: "Βάλε ένα χέρι και δες S, C, W, M και πρόταση για call." },
  { title: "Coach", text: "Ρώτα τον AI coach. Απαντά μόνο με βάση το playbook." },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 py-12 sm:py-20">
      <header className="flex flex-col gap-3">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Tichu <span className="text-accent">από το μηδέν στο hero</span>
        </h1>
        <p className="max-w-xl text-lg text-muted">
          Τρία βήματα: μαθαίνεις τους κανόνες, διαβάζεις τη στρατηγική και μετά εξασκείσαι με τον AI coach.
        </p>
      </header>

      <ol className="flex flex-col gap-3">
        {steps.map((s) => {
          const className = "flex gap-4 rounded-xl border border-accent bg-card p-5 hover:opacity-90";
          const body = (
            <>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-white">
                {s.n}
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="text-lg font-semibold">{s.title}</h2>
                <p className="text-sm text-muted">{s.text}</p>
                <span className="mt-1 text-sm font-semibold text-accent">{s.cta} →</span>
              </div>
            </>
          );
          return (
            <li key={s.n}>
              {s.staticFile ? (
                <a href={s.href} className={className}>
                  {body}
                </a>
              ) : (
                <Link href={s.href} className={className}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Σύντομα</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {later.map((s) => (
            <li key={s.title} className="rounded-xl border border-border bg-card p-4">
              <h3 className="font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
