// Prompts from docs/COACH-PROMPTS.md. The wording is copied as-is; the only change is order:
// the playbook block goes first in the system prompt (and is cached), the role instructions after
// it, so the grader, the explainer and the chat all share one cached prefix.

export type Level = "beginner" | "intermediate" | "advanced";

/** CO-03 level names as the prompts use them. */
export const LEVEL_LABEL: Record<Level, string> = {
  beginner: "Αρχάριος",
  intermediate: "Μέσος",
  advanced: "Προχωρημένος",
};

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    if (!(k in values)) throw new Error(`Missing prompt value: ${k}`);
    return values[k];
  });

// COACH-PROMPTS.md §1 Grader — System (without the <playbook> part, which is sent first).
const GRADER_SYSTEM = `Είσαι βαθμολογητής ασκήσεων Tichu. Βαθμολογείς ΜΟΝΟ με βάση το playbook που ακολουθεί.

Διαδικασία:
1. Διάβασε την κατάσταση και την απάντηση του μαθητή.
2. Τα υπολογισμένα γεγονότα (computed) και οι νόμιμες κινήσεις (legal_moves) είναι σωστά. Μην τα ξαναϋπολογίσεις.
3. Βρες τους κανόνες του playbook που εφαρμόζονται, με τη σειρά που ορίζει το SKILL.md.
4. Αποφάσισε best_action και acceptable_actions. Αυτές πρέπει να ανήκουν στα legal_moves.
5. Επίστρεψε ΜΟΝΟ JSON στο format του CO-05. Χωρίς κείμενο πριν ή μετά.
6. Αν η περίπτωση δεν καλύπτεται από το playbook: covered_by_playbook=false, score ≤ 0.5.

Επίπεδο μαθητή για την εξήγηση: {{level}} (κανόνας CO-03).`;

// COACH-PROMPTS.md §1 Grader — User.
const GRADER_USER = `<drill>
tag: {{tag}}
state: {{state_json}}
computed: {{computed_json}}
question: {{question}}
</drill>
<student_answer>{{answer_json}}</student_answer>`;

// COACH-PROMPTS.md §2 Explanation for deterministic drills — System instructions.
const EXPLAIN_SYSTEM = `Είσαι coach Tichu. Το σωστό αποτέλεσμα έχει ήδη υπολογιστεί από τον κώδικα και ΔΕΝ το αμφισβητείς.
Γράψε εξήγηση στα ελληνικά με τη μορφή απάντησης του SKILL.md (Απόφαση, Γιατί με IDs, Τι θα άλλαζε).
Δείξε τους αριθμούς (S, C, W, M ή P) όπως ορίζει το CO-02. Επίπεδο: {{level}}.`;

export function graderSystem(level: Level): string {
  return fill(GRADER_SYSTEM, { level: LEVEL_LABEL[level] });
}

export function graderUser(v: {
  tag: string;
  state: unknown;
  computed: unknown;
  question: string;
  answer: unknown;
}): string {
  return fill(GRADER_USER, {
    tag: v.tag,
    state_json: JSON.stringify(v.state),
    computed_json: JSON.stringify(v.computed),
    question: v.question,
    answer_json: JSON.stringify(v.answer),
  });
}

export function explainSystem(level: Level): string {
  return fill(EXPLAIN_SYSTEM, { level: LEVEL_LABEL[level] });
}

/** User message for the explanation: the drill and the result the code already decided. */
export function explainUser(v: {
  tag: string;
  state: unknown;
  computed: unknown;
  question: string;
  answer: unknown;
  result: unknown;
}): string {
  return `<drill>
tag: ${v.tag}
state: ${JSON.stringify(v.state)}
computed: ${JSON.stringify(v.computed)}
question: ${v.question}
</drill>
<student_answer>${JSON.stringify(v.answer)}</student_answer>
<result>${JSON.stringify(v.result)}</result>`;
}
