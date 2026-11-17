"use client";
// Plays one drill: shows the situation, collects the answer, shows the grade and explanation.
import Link from "next/link";
import { useState } from "react";
import type { Grade } from "@/ai/grade-schema";
import type { MoveOption } from "@/drills";
import type { DrillState, DrillType } from "@/drills/schema";
import { CardRow, PlayingCard } from "./PlayingCard";

/** What the browser gets: no expected answer and no computed facts before answering. */
export interface ClientDrill {
  id: string;
  type: DrillType;
  tag: string;
  context: string;
  question: string;
  state: DrillState;
  legalMoves: MoveOption[];
  nextId: string | null;
}

const SEATS: { seat: "1" | "2" | "3"; label: string }[] = [
  { seat: "3", label: "Αριστερός αντίπαλος" },
  { seat: "2", label: "Partner" },
  { seat: "1", label: "Δεξιός αντίπαλος" },
];

const CALL_LABEL = { tichu: "Tichu", grand: "Grand Tichu" } as const;
const WISH_RANKS = "23456789TJQKA".split("");

function Situation({ d }: { d: ClientDrill }) {
  const s = d.state;
  const anyCall = Object.values(s.calls).some((c) => c !== null);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{d.context}</p>
      {(s.cards_left || anyCall) && (
        <ul className="grid grid-cols-3 gap-2 text-sm">
          {SEATS.map(({ seat, label }) => (
            <li key={seat} className="rounded-lg border border-border bg-card p-2 text-center">
              <div className="font-medium">{label}</div>
              {s.cards_left && <div className="text-muted">{s.cards_left[seat]} κάρτες</div>}
              {s.calls[seat] && (
                <div className="mt-1 inline-block rounded-full bg-accent px-2 py-0.5 text-xs text-white">
                  {CALL_LABEL[s.calls[seat]!]}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {s.current_trick && (
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted">
            Στο τραπέζι ({SEATS.find((x) => x.seat === String(s.current_trick!.by))?.label ?? "εσύ"}):
          </span>
          <CardRow cards={s.current_trick.combo.cards} size="sm" />
        </div>
      )}
      {s.played.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted">Έχουν παιχτεί:</span>
          <CardRow cards={s.played} size="sm" />
        </div>
      )}
      {s.calls["0"] && (
        <p className="text-sm">
          Έχεις δηλώσει <strong>{CALL_LABEL[s.calls["0"]]}</strong>.
        </p>
      )}
    </div>
  );
}

function YesNo({ onAnswer, disabled, label }: { onAnswer: (v: boolean) => void; disabled: boolean; label: string }) {
  return (
    <div className="flex gap-3">
      <button className="btn-primary" disabled={disabled} onClick={() => onAnswer(true)}>
        Ναι, {label}
      </button>
      <button className="btn-secondary" disabled={disabled} onClick={() => onAnswer(false)}>
        Όχι
      </button>
    </div>
  );
}

function PassingInput({ hand, disabled, onSubmit }: { hand: string[]; disabled: boolean; onSubmit: (a: unknown) => void }) {
  const slots = [
    { key: "left", label: "Αριστερός" },
    { key: "partner", label: "Partner" },
    { key: "right", label: "Δεξιός" },
  ] as const;
  type Key = (typeof slots)[number]["key"];
  const [pick, setPick] = useState<Record<Key, number | null>>({ left: null, partner: null, right: null });
  const [active, setActive] = useState<Key>("left");
  const used = new Set(Object.values(pick).filter((v): v is number => v !== null));

  const choose = (i: number) => {
    if (used.has(i)) {
      // Clicking a chosen card removes it from its slot.
      const k = (Object.keys(pick) as Key[]).find((x) => pick[x] === i)!;
      setPick({ ...pick, [k]: null });
      setActive(k);
      return;
    }
    const next = { ...pick, [active]: i };
    setPick(next);
    const empty = slots.find((s) => next[s.key] === null);
    if (empty) setActive(empty.key);
  };
  const complete = slots.every((s) => pick[s.key] !== null);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        {slots.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setActive(s.key)}
            className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-sm ${
              active === s.key ? "border-accent ring-2 ring-accent" : "border-border"
            } bg-card`}
          >
            <span>{s.label}</span>
            {pick[s.key] !== null ? (
              <PlayingCard card={hand[pick[s.key]!]} size="sm" />
            ) : (
              <span className="flex h-12 w-9 items-center justify-center rounded-lg border border-dashed border-border text-muted">
                ?
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">Διάλεξε θέση και μετά κάρτα από το χέρι σου.</p>
      <div className="flex flex-wrap gap-1.5">
        {hand.map((c, i) => (
          <PlayingCard key={`${c}-${i}`} card={c} selected={used.has(i)} onClick={disabled ? undefined : () => choose(i)} />
        ))}
      </div>
      <button className="btn-primary self-start" disabled={disabled || !complete} onClick={() => onSubmit(pick)}>
        Υποβολή
      </button>
    </div>
  );
}

function HandEvalInput({ disabled, onSubmit }: { disabled: boolean; onSubmit: (a: unknown) => void }) {
  const [v, setV] = useState({ S: "", C: "", W: "", M: "" });
  const keys = ["S", "C", "W", "M"] as const;
  const valid = keys.every((k) => v[k] !== "" && !Number.isNaN(Number(v[k])));
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-2">
        {keys.map((k) => (
          <label key={k} className="flex flex-col gap-1 text-sm font-medium">
            {k}
            <input
              inputMode="decimal"
              className="rounded-lg border border-border bg-card px-2 py-2 text-base"
              value={v[k]}
              disabled={disabled}
              onChange={(e) => setV({ ...v, [k]: e.target.value.replace(",", ".") })}
            />
          </label>
        ))}
      </div>
      <button
        className="btn-primary self-start"
        disabled={disabled || !valid}
        onClick={() => onSubmit(Object.fromEntries(keys.map((k) => [k, Number(v[k])])))}
      >
        Υποβολή
      </button>
    </div>
  );
}

const ACTION_LABEL: Record<string, string> = { call: "δήλωση", no_call: "χωρίς δήλωση" };
const actionText = (a: string) => ACTION_LABEL[a] ?? a;

function Result({ grade, coach, nextId }: { grade: Grade; coach: boolean; nextId: string | null }) {
  const verdict = grade.score === 1 ? "Σωστό" : grade.score === 0.5 ? "Αποδεκτό" : "Λάθος";
  const color = grade.score === 1 ? "bg-[#1f8a5b]" : grade.score === 0.5 ? "bg-[#c08a1e]" : "bg-[#c0392b]";
  const numbers = Object.entries(grade.computed).filter(([, n]) => n !== null);
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold text-white ${color}`}>{verdict}</span>
        <span className="text-sm text-muted">
          Η απάντησή σου: <strong className="text-foreground">{actionText(grade.user_action)}</strong>
        </span>
      </div>
      <p>
        Καλύτερη κίνηση: <strong>{actionText(grade.best_action)}</strong>
        {grade.acceptable_actions.length > 0 && (
          <span className="text-muted"> · αποδεκτές: {grade.acceptable_actions.join(", ")}</span>
        )}
      </p>
      {numbers.length > 0 && (
        <p className="font-mono text-sm">{numbers.map(([k, n]) => `${k} = ${n}`).join("   ")}</p>
      )}
      <div className="whitespace-pre-wrap leading-relaxed">{grade.explanation}</div>
      {!coach && (
        <p className="text-sm text-muted">
          Ο AI coach δεν ήταν διαθέσιμος, οπότε βλέπεις μόνο το αποτέλεσμα του κώδικα.
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {grade.rules_applied.map((r) => (
          <span key={r} className="rounded-full border border-border px-2 py-0.5 font-mono text-xs">
            {r}
          </span>
        ))}
      </div>
      {nextId && (
        <Link href={`/drills/${nextId}`} className="btn-primary self-start">
          Επόμενη άσκηση →
        </Link>
      )}
    </section>
  );
}

export function DrillPlayer({ drill }: { drill: ClientDrill }) {
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ grade: Grade; coach: boolean } | null>(null);

  async function submit(answer: unknown) {
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch(`/api/drills/${drill.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answer),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Σφάλμα");
      setResult({ grade: data.grade, coach: data.coach });
      setStatus("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("idle");
    }
  }

  const busy = status !== "idle";
  const hand = drill.state.hand;
  const showHand = drill.type !== "passing";

  return (
    <div className="flex flex-col gap-6">
      <Situation d={drill} />

      {showHand && (
        <div className="flex flex-col gap-2">
          <span className="text-sm text-muted">Το χέρι σου ({hand.length} κάρτες):</span>
          <CardRow cards={hand} />
        </div>
      )}

      <h2 className="text-xl font-semibold">{drill.question}</h2>

      {drill.type === "grand_tichu" && (
        <YesNo label="Grand Tichu" disabled={busy} onAnswer={(call) => submit({ call })} />
      )}
      {drill.type === "tichu" && <YesNo label="Tichu" disabled={busy} onAnswer={(call) => submit({ call })} />}
      {drill.type === "hand_eval" && <HandEvalInput disabled={busy} onSubmit={submit} />}
      {drill.type === "passing" && <PassingInput hand={hand} disabled={busy} onSubmit={submit} />}
      {drill.type === "wish" && (
        <div className="flex flex-wrap gap-2">
          {WISH_RANKS.map((r, i) => (
            <button key={r} className="btn-secondary min-w-11" disabled={busy} onClick={() => submit({ wish: i + 2 })}>
              {r === "T" ? "10" : r}
            </button>
          ))}
          <button className="btn-secondary" disabled={busy} onClick={() => submit({ wish: "none" })}>
            Κανένα
          </button>
        </div>
      )}
      {drill.type === "dragon_gift" && (
        <div className="flex gap-3">
          <button className="btn-secondary" disabled={busy} onClick={() => submit({ to: "left" })}>
            Αριστερός ({drill.state.cards_left?.["3"]} κάρτες)
          </button>
          <button className="btn-secondary" disabled={busy} onClick={() => submit({ to: "right" })}>
            Δεξιός ({drill.state.cards_left?.["1"]} κάρτες)
          </button>
        </div>
      )}
      {drill.type === "play" && (
        <div className="flex flex-wrap gap-2">
          {drill.legalMoves.map((m, i) => (
            <button
              key={m.label}
              className="flex items-center gap-2 rounded-xl border border-border bg-card p-2 hover:border-accent disabled:opacity-50"
              disabled={busy}
              onClick={() => submit({ move: i })}
              aria-label={m.label}
            >
              {m.type === "pass" ? (
                <span className="px-3 py-3 font-semibold">Pass</span>
              ) : (
                <>
                  <span className="text-xs text-muted">{m.type}</span>
                  <span className="flex gap-1">
                    {m.cards.map((c, j) => (
                      <PlayingCard key={`${c}-${j}`} card={c} size="sm" />
                    ))}
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
      )}

      {status === "sending" && <p className="text-muted">Ο coach βαθμολογεί…</p>}
      {error && <p className="rounded-lg border border-[#c0392b] p-3 text-[#c0392b]">{error}</p>}
      {result && <Result grade={result.grade} coach={result.coach} nextId={drill.nextId} />}
    </div>
  );
}
