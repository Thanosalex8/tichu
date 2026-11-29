# Tichu · Από το μηδέν στο hero — οδηγίες project για το Claude Code

## Τι είναι
Μία εφαρμογή σε τρία βήματα: **① Κανόνες** (ο οδηγός κανόνων, `/rulebook/index.html`) → **② Στρατηγική** (το playbook, `/playbook`) → **③ Εξάσκηση** (drills με AI coach, `/drills`). Ενώθηκαν εδώ (2026-11-29) το παλιό «Tichu Rule book» και το «tichu-101».

Web app για **προσωποποιημένη εκπαίδευση στο Tichu με AI**. Ο χρήστης λύνει ασκήσεις (drills), παίρνει εξηγήσεις από έναν AI coach, και το app προσαρμόζει τις ασκήσεις στις αδυναμίες του.

## Πηγές αλήθειας (διάβασέ τες πριν από κάθε σημαντική αλλαγή)
| Αρχείο | Τι περιέχει |
|---|---|
| `.claude/skills/tichu-playbook/` | **Η μοναδική πηγή στρατηγικής** (κανόνες με IDs: R-, HE-, GT-, TC-, PS-, WI-, LD-, FL-, SP-, BM-, PT-, DF-, EG-, CC-, SC-, CO-, EX-) |
| `public/rulebook/` | Ο οδηγός κανόνων για παίκτες (στατικό HTML + PDF, βλ. `docs/RULEBOOK.md`). Είναι **κανόνες για ανθρώπους, όχι στρατηγική**. Για τον coach η πηγή μένει το playbook |
| `docs/SPEC.md` | Λειτουργίες, MVP, data model |
| `docs/ARCHITECTURE.md` | Stack, δομή φακέλων, ροή κλήσεων AI |
| `docs/COACH-PROMPTS.md` | System prompts του coach και του grader |
| `docs/MILESTONES.md` | Σειρά υλοποίησης και checklist |
| `docs/EVAL.md` | Πώς μετράμε αν το μοντέλο ακολουθεί το playbook |

Το playbook υπάρχει σε **ένα μόνο σημείο**, το `.claude/skills/tichu-playbook/`. Το φορτώνει ως skill το Claude Code όσο γράφεις κώδικα, και το ίδιο το διαβάζει το app στο runtime (`src/ai/playbook.ts`). Μην φτιάχνεις αντίγραφά του.

## Απαράβατοι κανόνες
1. **Στρατηγική μόνο από το playbook.** Μη γράφεις στρατηγική Tichu από μνήμης στον κώδικα, στα prompts ή στα drills. Αν κάτι λείπει από το playbook, ρώτα με. Μην το εφευρίσκεις.
2. **Οι κανόνες του παιχνιδιού υλοποιούνται σε ντετερμινιστικό κώδικα** (`src/engine/`) με unit tests. Το LLM δεν αποφασίζει ποτέ τι είναι νόμιμο, ούτε υπολογίζει S/C/W/M/P. Αυτά τα υπολογίζει ο κώδικας και τα περνά στο LLM.
3. **Το API key μένει μόνο στον server.** Διαβάζεται από `.env.local` (`ANTHROPIC_API_KEY`, `COACH_MODEL`). Ποτέ στον browser, ποτέ σε commit.
4. **Το playbook δεν αντιγράφεται στον κώδικα.** Το app διαβάζει τα `.md` στο runtime. Το prompt caching εφαρμόζεται στο block του playbook.
5. **Δομημένες έξοδοι:** ο grader επιστρέφει πάντα το JSON του `CO-05`, και γίνεται validation με schema (zod).
6. **Logging κόστους:** κάθε κλήση LLM καταγράφει model, input/output/cached tokens και κόστος.

## Γλώσσα και UI
- UI στα ελληνικά. Οι όροι του παιχνιδιού μένουν στα αγγλικά (Grand Tichu, Dragon, Phoenix, bomb, straight…).
- Οι κάρτες σχεδιάζονται με SVG/CSS. Είναι responsive, ώστε να παίζεται και από κινητό.
- Κώδικας και σχόλια στα αγγλικά.

## Τρόπος δουλειάς
- Ακολούθα τα `docs/MILESTONES.md` με τη σειρά. Μην ξεκινάς το επόμενο milestone πριν περάσουν τα tests και το acceptance του τρέχοντος.
- Μετά από κάθε milestone: τρέχεις tests, ανοίγεις το app, δοκιμάζεις τη ροή, ενημερώνεις τα checkboxes στο `MILESTONES.md` και κάνεις commit.
- Για αλλαγές που επηρεάζουν το data model ή την αρχιτεκτονική, πρότεινε πρώτα την αλλαγή και περίμενε έγκριση.

## Εντολές
```bash
npm install
npm run dev          # app στο http://localhost:3000
npm test             # unit tests (Vitest)
npm run lint         # ESLint
npm run build        # production build (γεννά και τα route types για το tsc)
npm run db:generate  # νέο migration στο drizzle/ μετά από αλλαγή στο src/db/schema.ts
npm run pdf          # ξαναφτιάχνει το public/rulebook/Tichu-Rulebook.pdf (Playwright)
npm run eval         # eval set (από το M3): npm run eval -- --model claude-opus-5-5
```
Η βάση (`data/tichu.db`) δημιουργείται αυτόματα με το πρώτο `getDb()`, εφαρμόζει τα migrations και φτιάχνει τον τοπικό χρήστη (id 1).
