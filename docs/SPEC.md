# Tichu 101 — Product Spec

## Στόχος
Ένας παίκτης Tichu, από αρχάριος μέχρι μέσος, να βελτιώνει τις αποφάσεις του (calls, πάσα, παιχνίδι, άμυνα, endgame) με σύντομες ασκήσεις και εξηγήσεις που βασίζονται στο playbook. Το app θυμάται τις αδυναμίες του και τις δουλεύει.

## Χρήστες
- v1: ένας τοπικός χρήστης, χωρίς login.
- Αργότερα: λογαριασμοί και deploy. Το data model έχει ήδη `user_id`.

## Λειτουργίες MVP

### 1. Placement (αρχική αξιολόγηση)
- 10 σενάρια που καλύπτουν τα βασικά tags: HAND_EVAL, GT_CALL, TICHU_CALL, PASSING, LEAD, PARTNER_SUPPORT, DEFENSE, ENDGAME.
- Αποτέλεσμα: επίπεδο (Αρχάριος / Μέσος / Προχωρημένος, βλ. CO-03) και αρχικό mastery ανά tag.

### 2. Drills
Κάθε drill έχει: κατάσταση (χέρι, ό,τι έχει παιχτεί, calls, σκορ, θέση), ερώτηση και επιλογές ή ελεύθερη επιλογή καρτών.

| Τύπος drill | Είσοδος χρήστη | Tag |
|---|---|---|
| Grand Tichu (8 κάρτες) | Ναι / Όχι | GT_CALL |
| Tichu (14 κάρτες) | Ναι / Όχι | TICHU_CALL |
| Μέτρηση χεριού | S, C, W, M | HAND_EVAL |
| Πάσα | 3 κάρτες: αριστερά / partner / δεξιά | PASSING |
| Wish | Τιμή ή «κανένα» | WISH |
| Επόμενη κίνηση | Συνδυασμός από τις νόμιμες κινήσεις ή pass | LEAD / FOLLOW / BOMBS / ENDGAME … |
| Dragon gift | Αριστερός / δεξιός αντίπαλος | DRAGON_GIFT |

- **Πηγή drills:** (α) τα χειροποίητα σενάρια (ξεκινώντας από το `EX-*` του playbook), (β) γεννήτρια που μοιράζει τυχαία χέρια και φιλτράρει όσα έχουν καθαρή απάντηση από τον κώδικα (calls και μέτρηση χεριού).
- **Βαθμολόγηση:** όπου η απάντηση υπολογίζεται ντετερμινιστικά (GT, Tichu, HAND_EVAL), τη βγάζει ο κώδικας και το LLM δίνει μόνο την εξήγηση. Στα υπόλοιπα drills βαθμολογεί ο grader LLM με το JSON του CO-05.

### 3. Προσωποποίηση
- Mastery ανά tag (0–100), με εκθετικό κινητό μέσο όρο των τελευταίων score.
- Επιλογή επόμενου drill: 60% από το tag με το χαμηλότερο mastery, 25% spaced repetition (drills που ο χρήστης έκανε λάθος, σε 1, 3 και 7 ημέρες), 15% τυχαίο από άλλα tags.
- Η δυσκολία ανεβαίνει όταν το mastery του tag ξεπεράσει το 75 και κατεβαίνει κάτω από 40.
- Το επίπεδο του χρήστη (CO-03) καθορίζει πόσο αναλυτική είναι η εξήγηση.

### 4. Dashboard προόδου
Mastery ανά tag, ιστορικό sessions, οι 3 πιο συχνοί `mistake_type`, κόστος AI ανά ημέρα.

### 5. Hand review
Card picker για 8 ή 14 κάρτες και προαιρετικό context (calls, σκορ). Ο κώδικας υπολογίζει S/C/W/M/P και ο coach εξηγεί και προτείνει call και πάσα.

### 6. Coach chat
Συνομιλία με τον coach. Του περνάμε το προφίλ του χρήστη (επίπεδο, αδύναμα tags, πρόσφατα λάθη). Απαντά μόνο με βάση το playbook και παραθέτει IDs κανόνων.

## Εκτός scope για το v1
Multiplayer, bots που παίζουν πλήρες παιχνίδι, πληρωμές, λογαριασμοί.

## Data model (αρχικό)
```
users(id, name, level, created_at)
drills(id, type, tag, difficulty, state_json, question, expected_json, source['handmade'|'generated'], playbook_refs)
attempts(id, user_id, drill_id, answer_json, grade_json, score, mistake_type, model, created_at)
mastery(user_id, tag, value, updated_at)
reviews(user_id, drill_id, due_at, interval_days)        -- spaced repetition
chat_messages(id, user_id, role, content, created_at)
llm_calls(id, purpose, model, input_tokens, output_tokens, cached_tokens, cost_usd, latency_ms, created_at)
```

## Μορφή κατάστασης χεριού (`state_json`)
```json
{
  "phase": "grand_tichu | pass | tichu | play",
  "hand": ["DRG","A","Kj","..."],
  "seat": 0,
  "calls": {"0": null, "1": "tichu", "2": null, "3": null},
  "cards_left": {"0": 14, "1": 9, "2": 11, "3": 3},
  "played": ["A","PHX","..."],
  "current_trick": {"by": 1, "combo": {"type": "single", "cards": ["K"]}},
  "passed": {"left": "7", "partner": "K", "right": "3"},
  "score": {"us": 450, "them": 720},
  "legal_moves": [{"type": "single", "cards": ["A"]}, {"type": "pass"}]
}
```
Συμβολισμός καρτών: όπως στο `SKILL.md` του playbook.
