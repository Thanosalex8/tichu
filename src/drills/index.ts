// Loads handmade drills and adds the engine-computed facts (legal moves, S/C/W/M, P).
import fs from "node:fs";
import path from "node:path";
import { formatCard, parseHand, rankChar } from "@/engine/cards";
import { type Combo, identify } from "@/engine/combos";
import { type CallContext, grandTichuDecision, tichuDecision } from "@/engine/decisions";
import { evaluateHand, type HandEvaluation } from "@/engine/evaluate";
import { legalMoves, type Move } from "@/engine/legal";
import { type DrillFile, drillFileSchema, type DrillState } from "./schema";

const HANDMADE_DIR = path.join(process.cwd(), "src", "drills", "handmade");

export interface MoveOption {
  /** Stable text label, also what the grader must use for best_action (e.g. "pair 8 8", "pass"). */
  label: string;
  type: string;
  cards: string[];
}

export interface Computed {
  S?: number;
  C?: number;
  W?: number;
  M?: number;
  P?: number;
  grouping?: string[];
  decision?: { call: boolean; threshold: number; rules: string[] };
}

export interface PreparedDrill extends DrillFile {
  legalMoves: MoveOption[];
  computed: Computed;
}

export function moveLabel(m: Move): string {
  if (m.type === "pass") return "pass";
  return `${m.type} ${m.cards.map(formatCard).join(" ")}`;
}

function toOption(m: Move): MoveOption {
  if (m.type === "pass") return { label: "pass", type: "pass", cards: [] };
  return { label: moveLabel(m), type: m.type, cards: m.cards.map(formatCard) };
}

/** Deterministic order for legal moves: pass last, then by type, rank and cards. */
function sortMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    if (a.type === "pass" || b.type === "pass") return a.type === "pass" ? 1 : -1;
    if (a.cards.length !== b.cards.length) return a.cards.length - b.cards.length;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return moveLabel(a).localeCompare(moveLabel(b));
  });
}

function tableCombo(state: DrillState): Combo | null {
  const t = state.current_trick;
  if (!t) return null;
  const combos = identify(parseHand(t.combo.cards)).filter((c) => c.type === t.combo.type);
  if (combos.length === 0) throw new Error(`Invalid trick on the table: ${JSON.stringify(t)}`);
  return combos.sort((a, b) => b.rank - a.rank)[0];
}

function callContext(state: DrillState): CallContext {
  const partner = state.calls["2"];
  const opponents = [state.calls["1"], state.calls["3"]].filter((c) => c !== null);
  return { score: state.score, partnerCall: partner, opponentCalls: opponents };
}

const groupingText = (e: HandEvaluation) => e.groups.map((g) => g.cards.join(" "));

function compute(d: DrillFile): { legal: MoveOption[]; computed: Computed } {
  const hand = parseHand(d.state.hand);
  switch (d.type) {
    case "grand_tichu": {
      const dec = grandTichuDecision(hand, callContext(d.state));
      return {
        legal: [],
        computed: { P: dec.P, decision: { call: dec.call, threshold: dec.threshold, rules: dec.rules } },
      };
    }
    case "tichu":
    case "hand_eval": {
      const dec = tichuDecision(hand, callContext(d.state));
      const e = dec.evaluation;
      return {
        legal: [],
        computed: {
          S: e.S,
          C: e.C,
          W: e.W,
          M: e.M,
          grouping: groupingText(e),
          decision: { call: dec.call, threshold: dec.threshold, rules: dec.rules },
        },
      };
    }
    case "play": {
      const played = parseHand(d.state.played);
      const e = evaluateHand(hand, { played, includeLongSets: true });
      const moves = sortMoves(legalMoves(hand, tableCombo(d.state), { wish: d.state.wish ?? null }));
      return {
        legal: moves.map(toOption),
        computed: { S: e.S, C: e.C, W: e.W, M: e.M, grouping: groupingText(e) },
      };
    }
    case "passing": {
      const e = evaluateHand(hand);
      return { legal: [], computed: { S: e.S, C: e.C, W: e.W, M: e.M, grouping: groupingText(e) } };
    }
    case "wish":
    case "dragon_gift":
      return { legal: [], computed: {} };
  }
}

export function prepareDrill(d: DrillFile): PreparedDrill {
  const { legal, computed } = compute(d);
  return {
    ...d,
    state: { ...d.state },
    legalMoves: legal,
    computed,
  };
}

let cache: PreparedDrill[] | undefined;

/** All handmade drills, validated and prepared, sorted by id. */
export function loadDrills(): PreparedDrill[] {
  if (cache) return cache;
  const files = fs.readdirSync(HANDMADE_DIR).filter((f) => f.endsWith(".json")).sort();
  const drills = files.map((f) => {
    const raw = JSON.parse(fs.readFileSync(path.join(HANDMADE_DIR, f), "utf8"));
    const parsed = drillFileSchema.safeParse(raw);
    if (!parsed.success) throw new Error(`Invalid drill ${f}: ${parsed.error.message}`);
    return prepareDrill(parsed.data);
  });
  cache = drills;
  return drills;
}

export function getDrill(id: string): PreparedDrill | undefined {
  return loadDrills().find((d) => d.id === id);
}

/** Wish values offered to the player (R-20: 2..A). */
export const WISH_VALUES = Array.from({ length: 13 }, (_, i) => ({ value: i + 2, label: rankChar(i + 2) }));
