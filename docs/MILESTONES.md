# Tichu 101 — Milestones

Κάθε milestone τελειώνει με: πράσινα tests, app που τρέχει, δοκιμή της ροής, ενημέρωση των checkboxes και commit.

## M0 — Στήσιμο
- [x] Next.js + TypeScript + Tailwind + Vitest + Drizzle/SQLite
- [x] `.env.local` (ANTHROPIC_API_KEY, COACH_MODEL) και `.gitignore`
- [x] Αρχική σελίδα «Tichu 101» που τρέχει
- [x] Προεπιλεγμένος τοπικός χρήστης (id 1) που δημιουργείται αυτόματα στη βάση
- [x] Test που ελέγχει ότι το playbook υπάρχει στο `.claude/skills/tichu-playbook/`
- **Acceptance:** `npm run dev` και `npm test` περνούν.

## M1 — Rules engine
- [x] `cards.ts`: 56 κάρτες, parsing και εμφάνιση συμβολισμού
- [x] `combos.ts`: όλοι οι συνδυασμοί R-10…R-14, Phoenix ως wild (R-22), MJ σε straight
- [x] `legal.ts`: νόμιμες κινήσεις, bombs εκτός σειράς, DOG, wish (R-20, ρυθμίσιμο το house rule για bombs)
- [x] `scoring.ts`: σκορ γύρου (R-25…R-34)
- [x] `evaluate.ts` και `decisions.ts`: S/C/W/M/P και αποφάσεις GT/TC
- **Acceptance:** τα EX-01…EX-05 του playbook βγάζουν **ακριβώς** τους ίδιους αριθμούς και αποφάσεις σε tests. ✅ (playbook v1.2)

## M2 — Κάρτες και drills
- [x] SVG/CSS κάρτες και card picker
- [x] Τα EX-01…EX-14 ως handmade drills (JSON)
- [x] Σελίδα drill: κατάσταση, ερώτηση, απάντηση
- [x] Ντετερμινιστική βαθμολόγηση για GT/TC/HAND_EVAL και grader LLM για τα υπόλοιπα
- [x] Logging στο `llm_calls`
- *(Εκκρεμεί: η δοκιμή με πραγματικό ANTHROPIC_API_KEY. Χωρίς key, τα GT/TC/HAND_EVAL δίνουν το αποτέλεσμα του κώδικα και τα υπόλοιπα drills δείχνουν μήνυμα ότι ο coach δεν είναι διαθέσιμος.)*
- **Acceptance:** παίζω όλα τα 14 drills από browser και κινητό και παίρνω εξήγηση με IDs κανόνων.

## M3 — Eval
- [x] Eval set (βλ. `docs/EVAL.md`): 33 περιπτώσεις (παραλλαγές των EX, όχι αυτούσια), εγκρίθηκε 2026-11-17
- [x] `npm run eval -- --model X`: συμφωνία, tokens, κόστος, λάθη (`--dry`, `--only`, `--rescore`)
- [x] Τοπικός πάροχος Ollama (`COACH_PROVIDER=ollama`): `qwen3:32b`: 55% action agreement χωρίς thinking, 81% με `OLLAMA_THINK=1` (αλλά ~87 δευτ. ανά case). Τα reports μένουν τοπικά στο `evals/reports/` (gitignored)
- **Acceptance:** report για Opus και Sonnet. Το Opus έχει ≥ 90% συμφωνία, αλλιώς προτείνονται αλλαγές στα prompts ή στο playbook.
- *(Εκκρεμεί: τα reports Opus και Sonnet, που χρειάζονται κλήσεις στο Anthropic API με κόστος. Περιμένει έγκριση.)*

## M3.5 — Από το μηδέν (εγκρίθηκε 2026-11-17, μετά το M3)
- [x] Ενοποίηση (2026-11-29): αρχική σελίδα με διαδρομή 3 βημάτων, ο οδηγός κανόνων στο `public/rulebook/`, σελίδες `/playbook` που διαβάζουν το playbook στο runtime
- *(Ο οδηγός κανόνων είναι έτοιμο υλικό για τα πρώτα μαθήματα R-*. Τα κλειδωμένα μαθήματα δεν έχουν φτιαχτεί ακόμα.)*
- [ ] Μονοπάτι μαθημάτων με κλείδωμα: τι είναι το Tichu (R-01…R-07) → συνδυασμοί (R-10…R-14) → ειδικές κάρτες και πόντοι (R-20…R-25) → μέτρηση χεριού (HE-*) → τα drills των calls, πάσας, παιχνιδιού, endgame
- [ ] Drills αναγνώρισης («ποιος συνδυασμός είναι αυτός;», «είναι νόμιμη η κίνηση;») βαθμολογούμενα από τον κώδικα
- [ ] Το διδακτικό υλικό πρώτα προτείνεται για προσθήκη στο playbook και εγκρίνεται από τον χρήστη (καμία στρατηγική από μνήμης)
- [ ] Αλλαγή data model (επίπεδο μαθήματος ανά χρήστη): προτείνεται και εγκρίνεται πριν την υλοποίηση
- **Acceptance:** χρήστης που δεν ξέρει Tichu φτάνει στα drills των calls περνώντας τα μαθήματα με τη σειρά.

## M4 — Προσωποποίηση
- [ ] Placement (10 σενάρια) και επίπεδο χρήστη
- [ ] Mastery ανά tag, selector (60/25/15), spaced repetition 1/3/7 ημερών
- [ ] Γεννήτρια τυχαίων χεριών για GT/TC/HAND_EVAL
- [ ] Dashboard προόδου
- **Acceptance:** μετά από 3 λάθη σε ένα tag, το επόμενο session το προτιμά.

## M5 — Coach chat και hand review
- [ ] Hand review με υπολογισμούς και εξήγηση
- [ ] Coach chat με streaming και προφίλ χρήστη
- **Acceptance:** ερώτηση εκτός playbook απαντιέται με τη σωστή επισήμανση.

## M6 — Polish
- [ ] Onboarding, άδειες καταστάσεις, χειρισμός σφαλμάτων API
- [ ] Ρυθμίσεις: μοντέλο, house rules, σύμβαση μονός/ζυγός (PS-05)
- [ ] Έλεγχος σε κινητό
