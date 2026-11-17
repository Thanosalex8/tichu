# Tichu 101 — Αρχιτεκτονική

## Προτεινόμενο stack (το Claude Code μπορεί να προτείνει αλλαγές στο plan mode)
- **Next.js (App Router) + TypeScript**: UI και API routes σε ένα project.
- **SQLite** μέσω Drizzle ORM: τοπικό αρχείο `data/tichu.db`.
- **Anthropic TypeScript SDK** (`@anthropic-ai/sdk`) για τις κλήσεις του coach και του grader.
- **zod** για schemas (CO-05, state_json).
- **Vitest** για tests και **Tailwind** για styling.

## Δομή φακέλων
```
.claude/skills/tichu-playbook/  playbook: μοναδική πηγή, skill του Claude Code και runtime του app
src/
  engine/                     ντετερμινιστικοί κανόνες Tichu
    cards.ts                  τράπουλα, συμβολισμός, parsing ("Kj", "DRG"…)
    combos.ts                 αναγνώριση συνδυασμών (R-10…R-14), σύγκριση
    legal.ts                  νόμιμες κινήσεις δεδομένης λεβάδας και wish
    evaluate.ts               S, C, W, M (HE-*) και P (GT-01)
    decisions.ts              ντετερμινιστικές αποφάσεις GT-02/03, TC-03/04
    scoring.ts                σκορ γύρου (R-25…R-34)
  drills/
    handmade/*.json           χειροποίητα σενάρια
    generator.ts              τυχαία χέρια με φίλτρο σαφήνειας
    selector.ts               επιλογή επόμενου drill (mastery και spaced repetition)
  ai/
    playbook.ts               φόρτωση .md και επιλογή αρχείων ανά tag
    prompts.ts                χτίσιμο prompts από το docs/COACH-PROMPTS.md
    client.ts                 Anthropic client (και τοπικός πάροχος Ollama), caching, logging κόστους
    grader.ts                 βαθμολόγηση και validation με το CO-05
    coach.ts                  εξηγήσεις και chat
  db/                         schema και queries
  app/                        σελίδες: /, /placement, /drill, /review, /coach, /progress
evals/                        eval set και runner
tests/
```

## Ροή μιας άσκησης
1. Ο `selector` διαλέγει drill και ο `engine` συμπληρώνει τα `legal_moves` και τα υπολογισμένα S/C/W/M/P.
2. Ο χρήστης απαντά.
3. Αν το drill έχει ντετερμινιστική απάντηση (GT, Tichu, HAND_EVAL), ο κώδικας βαθμολογεί και το LLM κάνει μόνο την εξήγηση. Αλλιώς καλείται ο `grader`.
4. Validation του JSON (CO-05). Αν αποτύχει, γίνεται 1 retry και μετά ακολουθεί fallback μήνυμα.
5. Ενημερώνονται τα `attempts`, `mastery` και `reviews`.

## Κλήσεις LLM
- **Prompt caching:** το system prompt έχει δύο blocks: πρώτα το playbook ([SKILL.md] → [όλα τα references]) με `cache_control` στο τέλος του, και μετά τις οδηγίες ρόλου. Έτσι ο grader, οι εξηγήσεις και το chat μοιράζονται το ίδιο cached prefix (`src/ai/client.ts`). Για σταθερό cache prefix φορτώνουμε πάντα **όλο** το playbook (~460 γραμμές, αρκετά μικρό).
- **Μοντέλο:** από το `COACH_MODEL` (default `claude-opus-5-5`). Το eval μπορεί να το αλλάξει.
- **Τοπικός πάροχος (Ollama):** με `COACH_PROVIDER=ollama` ο coach τρέχει τοπικά (default `COACH_MODEL=qwen3:32b`, κόστος 0). Προαιρετικά: `OLLAMA_HOST`, `OLLAMA_NUM_CTX` (default 40960, πρέπει να χωρά ολόκληρο το playbook), `OLLAMA_THINK=1`. Δεν υπάρχει prompt caching στον τοπικό πάροχο.
- **Δεδομένα προς το LLM:** πάντα τα υπολογισμένα γεγονότα από τον engine. Το LLM δεν τα υπολογίζει μόνο του.
- **Streaming** για το coach chat, ενώ ο grader δεν κάνει streaming.
