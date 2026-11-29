# Οδηγός κανόνων (public/rulebook/)

Μεταφέρθηκε από το παλιό project «Tichu Rule book» (2026-11-29). Το Next.js τον σερβίρει στο `/rulebook/index.html`, και ανοίγει και μόνος του με διπλό κλικ στο `public/rulebook/index.html`.

Αλλαγές μετά τη μεταφορά: το κουμπί «← Διαδρομή Tichu» στην πάνω μπάρα εμφανίζεται μόνο όταν τον ανοίγεις μέσα από το app. Το PDF το φτιάχνεις με `npm run pdf` από τη ρίζα του project (`scripts/make-pdf.mjs`). Ο φάκελος `public/rulebook/` εξαιρείται από το ESLint.

## Δικές σου φωτογραφίες
Βάλε αρχεία στο `public/rulebook/img/photos/` με αυτά τα ονόματα και θα εμφανιστούν μόνα τους στη θέση των διακεκομμένων πλαισίων:
- `public/rulebook/img/photos/tichu-table.jpg` (ενότητα 1, «Τι είναι το Tichu»)
- `public/rulebook/img/photos/tichu-deck.jpg` (ενότητα 2, «Η τράπουλα»)

Αν δεν υπάρχει το αρχείο, στην οθόνη φαίνεται ένα placeholder και στην εκτύπωση **δεν** φαίνεται τίποτα.
Για περισσότερες φωτογραφίες αντίγραψε ένα `<figure class="photo-slot" data-photo>…</figure>` από το `index.html` και άλλαξε το `src`, το `alt` και τη λεζάντα.

## Τα φύλλα
Φτιάχνονται από το `public/rulebook/img/cards.js` (SVG που παράγεται από κώδικα, δικό μας σχέδιο, όχι το επίσημο artwork). Στο HTML:
```html
<span class="hand" data-cards="j7 p7 s7 w7" data-label="Τετράδα εφτάρια"></span>
```
- Χρώματα: `j` Νεφρίτης, `p` Παγόδες, `s` Αστέρια, `w` Σπαθιά. Αξίες: `2`–`10`, `J Q K A`.
- Ειδικά: `MJ`, `DOG`, `PHX`, `DRG`. Κλειστό φύλλο: `BACK`.
- `PHX=7` εμφανίζει ετικέτα «= 7», `~j5` αχνό φύλλο, `!j5` τονισμένο, `|` κενό ανάμεσα σε ομάδες.
- Μέγεθος: `data-size="xs|sm|lg"` (προεπιλογή: μεσαίο).

## Αρχεία
```
index.html          όλο το βιβλίο
css/style.css       οθόνη
css/print.css       εκτύπωση / PDF (@page A4, κεφαλίδα, υποσέλιδο, αλλαγές σελίδας)
img/cards.js        φύλλα SVG
img/photos/         δικές σου φωτογραφίες
fonts/              Noto Serif + Inter (woff2, ελληνικά)
scripts/make-pdf.mjs
```

## Σημειώσεις
- Τα περιεχόμενα στο PDF δεν έχουν αριθμούς σελίδων (το Chromium δεν υποστηρίζει `target-counter`). Οι σύνδεσμοι δουλεύουν στην οθόνη και στο PDF.
- Οι κανόνες βασίζονται στον επίσημο κανονισμό των Fata Morgana / Abacusspiele (μέσω μετάφρασης) και είναι γραμμένοι με δικά μας λόγια.
