# Tichu 101 — Eval

## Σκοπός
Να μετράμε πόσο πιστά ακολουθεί ένα μοντέλο το playbook και με τι κόστος, ώστε να διαλέξουμε το φθηνότερο μοντέλο που κάνει σωστά τη δουλειά.

## Αρχεία
```
evals/cases/*.json     μία περίπτωση ανά αρχείο
evals/run.ts           runner
evals/reports/         αποτελέσματα (markdown και json), ένα ανά εκτέλεση
```

## Μορφή περίπτωσης
```json
{
  "id": "EV-TC-004",
  "tag": "TICHU_CALL",
  "difficulty": 2,
  "state": { "...": "όπως state_json στο SPEC" },
  "question": "Δηλώνεις Tichu;",
  "student_answer": {"call": false},
  "expected": {
    "best_action": "call",
    "acceptable_actions": [],
    "must_cite": ["HE-09", "TC-03"],
    "covered_by_playbook": true,
    "mistake_type": "undercall"
  },
  "source": "EX-04"
}
```

## Κάλυψη (ελάχιστο 25 περιπτώσεις)
- 3 ανά tag για GT_CALL, TICHU_CALL, PASSING, LEAD/FOLLOW, PARTNER_SUPPORT, DEFENSE, BOMBS, ENDGAME
- 1–2 για WISH, DRAGON_GIFT, SPECIAL_CARDS
- 2 περιπτώσεις **εκτός playbook**: το μοντέλο πρέπει να βγάλει `covered_by_playbook: false`
- 2 περιπτώσεις όπου ο μαθητής απαντά σωστά, ώστε να ελέγχουμε ότι το μοντέλο δεν «βρίσκει» λάθος

## Μετρικές
- **Action agreement:** `best_action` ίδια με την αναμενόμενη (ή μέσα στο `acceptable_actions`).
- **Grading agreement:** ίδιο `score` και ίδιο `mistake_type`.
- **Citation recall:** ποσοστό των `must_cite` που υπάρχουν στα `rules_applied`.
- **Coverage honesty:** σωστό `covered_by_playbook`.
- **Schema validity:** έγκυρο JSON με την πρώτη προσπάθεια.
- **Κόστος:** μέσα tokens (input, cached, output), $ ανά περίπτωση, latency.

## Report
Πίνακας ανά μοντέλο και ανά tag, μαζί με λίστα αποτυχιών (περίπτωση, αναμενόμενο, απάντηση μοντέλου).
Όταν μια αποτυχία οφείλεται σε ασάφεια του playbook, ο runner την επισημαίνει για να διορθωθεί το playbook και όχι το prompt.
