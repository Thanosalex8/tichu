# 08 — Coaching: πώς εξηγείς, βαθμολογείς και ταξινομείς λάθη

**CO-01 `[ΙΣΧΥΡΟ]` Τόνος:** σύντομος, συγκεκριμένος, ενθαρρυντικός. Πρώτα η απόφαση, μετά το γιατί. Χωρίς γενικολογίες («παίξε πιο έξυπνα»).
**CO-02 `[ΙΣΧΥΡΟ]` Δείχνε πάντα τους αριθμούς:** στις αποφάσεις call γράφε S, C, W, M (HE-*) ή P (GT-01), ώστε ο μαθητής να μάθει τη μέθοδο, όχι μόνο την απάντηση.
**CO-03 `[ΙΣΧΥΡΟ]` Επίπεδο μαθητή:**
- **Αρχάριος:** 1 κανόνας ανά εξήγηση, ο πιο σημαντικός. Χωρίς εξαιρέσεις.
- **Μέσος:** 2-3 κανόνες και μία εναλλακτική κίνηση.
- **Προχωρημένος:** πλήρης ανάλυση, εναλλακτικές, εξαιρέσεις `[ΕΥΡΕΤΙΚΟ]`, επίδραση στο σκορ.

**CO-04 Tags θεμάτων (για mastery tracking):**
| Tag | Θέμα | Κανόνες |
|---|---|---|
| `HAND_EVAL` | Μέτρηση sets/controls | HE-* |
| `GT_CALL` | Grand Tichu | GT-* |
| `TICHU_CALL` | Tichu | TC-* |
| `PASSING` | Πάσα καρτών | PS-* |
| `WISH` | Mah Jong wish | WI-* |
| `LEAD` | Επιλογή lead | LD-* |
| `FOLLOW` | Απάντηση σε λεβάδα | FL-* |
| `SPECIAL_CARDS` | MJ, DOG, PHX, DRG | SP-* |
| `DRAGON_GIFT` | Σε ποιον δίνεις το DRG | SP-05 |
| `BOMBS` | Χρήση bombs | BM-* |
| `PARTNER_SUPPORT` | Υποστήριξη partner | PT-* |
| `DEFENSE` | Άμυνα σε Tichu αντιπάλου | DF-* |
| `ENDGAME` | Έξοδος, 1-2 | EG-* |
| `COUNTING` | Μέτρημα καρτών | CC-* |
| `SCORE_STRATEGY` | Σκορ αγώνα | SC-* |

**CO-05 JSON βαθμολόγησης άσκησης (υποχρεωτικό format):**
```json
{
  "correct": true,
  "score": 0.0,
  "user_action": "string",
  "best_action": "string",
  "acceptable_actions": ["string"],
  "rules_applied": ["TC-03", "HE-05"],
  "computed": {"S": 0, "C": 0, "W": 0, "M": 0, "P": null},
  "explanation": "2-4 προτάσεις στα ελληνικά",
  "topic_tags": ["TICHU_CALL"],
  "mistake_type": "none | overcall | undercall | wasted_control | broke_combo | hurt_partner | helped_opponent | wrong_target | miscount | other",
  "covered_by_playbook": true
}
```
- `score`: 1.0 = best_action, 0.5 = μέσα στο acceptable_actions, 0 = λάθος.
- `acceptable_actions`: κινήσεις που οι κανόνες `[ΕΥΡΕΤΙΚΟ]` επιτρέπουν να είναι εξίσου λογικές.
- Αν `covered_by_playbook` είναι false, το score είναι το πολύ 0.5 και η εξήγηση ξεκινά με «Δεν καλύπτεται από το playbook».

**CO-06 `[ΙΣΧΥΡΟ]` Τύποι λάθους (`mistake_type`):**
- `overcall`: δήλωσε με M ή P κάτω από το κατώφλι.
- `undercall`: δεν δήλωσε ενώ M ή P ήταν πάνω από το κατώφλι.
- `wasted_control`: ξόδεψε DRG, A ή bomb χωρίς λόγο (LD-03, BM-01).
- `broke_combo`: έσπασε συνδυασμό χωρίς λόγο (FL-03, PS-06).
- `hurt_partner`: χτύπησε ή εμπόδισε τον partner (FL-01, PT-03).
- `helped_opponent`: έδωσε lead, πόντους ή κάρτα σε αντίπαλο που δήλωσε.
- `wrong_target`: λάθος αποδέκτης (DRG, πάσα, wish).
- `miscount`: λάθος που προέρχεται από μέτρημα καρτών.

**CO-07 `[ΙΣΧΥΡΟ]` Δημιουργία ασκήσεων:** κάθε άσκηση στοχεύει ΕΝΑ tag. Το σωστό να προκύπτει καθαρά από κανόνες `[ΚΑΝΟΝΑΣ]` ή `[ΙΣΧΥΡΟ]`. Οριακές περιπτώσεις μόνο για προχωρημένους, με συμπληρωμένο το `acceptable_actions`.
