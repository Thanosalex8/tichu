/* Φύλλα Tichu σε SVG — δικό μας σχέδιο.
   Χρήση στο HTML:  <span class="hand" data-cards="j7 p7 s7 w7" data-label="Τετράδα εφτάρια"></span>
   Σύνταξη φύλλου:  <χρώμα><αξία>   χρώμα: j=Νεφρίτης p=Παγόδες s=Αστέρια w=Σπαθιά
                    αξία: 2..10 J Q K A      π.χ.  j10  pK  sA  w2
   Ειδικά:          MJ (Mah Jong)  DOG  PHX (Φοίνικας)  DRG (Δράκος)  BACK (πλάτη)
   Τροποποιητές:    PHX=7  → ο Φοίνικας «παριστάνει» το 7 (εμφανίζεται ετικέτα)
                    ~j5    → αχνό φύλλο   !j5 → τονισμένο φύλλο
                    |      → κενό ανάμεσα σε ομάδες φύλλων
   Μέγεθος: data-size="sm|md|lg" ή στο CSS --cw.  data-fan="1" → φύλλα που επικαλύπτονται. */
(function () {
  'use strict';

  var SUITS = {
    j: { sym: 's-jade',   name: 'Νεφρίτης', col: '#17795a' },
    p: { sym: 's-pagoda', name: 'Παγόδες',  col: '#2a5aa8' },
    s: { sym: 's-star',   name: 'Αστέρια',  col: '#a8650a' },
    w: { sym: 's-sword',  name: 'Σπαθιά',   col: '#b0261c' }
  };
  var RANKNAME = { J: 'Βαλές', Q: 'Ντάμα', K: 'Βασιλιάς', A: 'Άσσος' };

  var SPRITE =
    '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
    /* Νεφρίτης: δίσκος με τρύπα */
    '<symbol id="s-jade" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M12 1.5a10.5 10.5 0 1 0 0 21a10.5 10.5 0 1 0 0-21Z M12 8.3a3.7 3.7 0 1 1 0 7.4a3.7 3.7 0 1 1 0-7.4Z"/></symbol>' +
    /* Παγόδες: τρία κεραμίδια */
    '<symbol id="s-pagoda" viewBox="0 0 24 24"><g fill="currentColor"><rect x="11.4" y="0.6" width="1.2" height="3"/><path d="M8.6 8 L12 3.6 L15.4 8Z"/><path d="M6.4 13 L12 8.8 L17.6 13Z"/><path d="M3.6 18.4 L12 13.8 L20.4 18.4Z"/><rect x="6" y="19.4" width="12" height="2.2" rx="0.6"/></g></symbol>' +
    /* Αστέρια */
    '<symbol id="s-star" viewBox="0 0 24 24"><polygon fill="currentColor" points="12,1 14.7,8.3 22.5,8.6 16.4,13.4 18.5,20.9 12,16.6 5.5,20.9 7.6,13.4 1.5,8.6 9.3,8.3"/></symbol>' +
    /* Σπαθιά */
    '<symbol id="s-sword" viewBox="0 0 24 24"><g fill="currentColor"><polygon points="12,0.8 14.8,5 14.8,15 9.2,15 9.2,5"/><rect x="4.6" y="15.4" width="14.8" height="2.4" rx="1"/><rect x="10.7" y="17.8" width="2.6" height="3.4"/><circle cx="12" cy="22" r="1.6"/></g></symbol>' +
    '</defs></svg>';

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

  function frame(bg, stroke) {
    return '<rect x="1.5" y="1.5" width="97" height="147" rx="9" fill="' + bg + '" stroke="' + stroke + '" stroke-width="2"/>' +
           '<rect x="5" y="5" width="90" height="140" rx="6" fill="none" stroke="' + stroke + '" stroke-opacity=".28" stroke-width="1"/>';
  }

  /* γωνίες: κείμενο πάνω αριστερά + αντίγραφο γυρισμένο 180° κάτω δεξιά */
  function corners(inner) {
    return '<g>' + inner + '</g><g transform="rotate(180 50 75)">' + inner + '</g>';
  }

  function svgWrap(body, label) {
    return '<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(label) + '">' + body + '</svg>';
  }

  function suitCard(suit, rank) {
    var s = SUITS[suit];
    var rn = RANKNAME[rank] || rank;
    var big = (rank === 'A') ? 60 : 50;
    var fs = rank === '10' ? 19 : 22;
    var tx = rank === '10' ? 9 : 11;
    var body = frame('#fffdf5', s.col) +
      '<g style="color:' + s.col + '">' +
      corners('<text x="' + tx + '" y="26" font-family="Noto Serif, serif" font-weight="700" font-size="' + fs + '" fill="' + s.col + '">' + rank + '</text>' +
              '<use href="#' + s.sym + '" x="9" y="30" width="15" height="15"/>') +
      '<use href="#' + s.sym + '" x="' + (50 - big / 2) + '" y="' + (75 - big / 2) + '" width="' + big + '" height="' + big + '"/>' +
      '</g>';
    return svgWrap(body, rn + ' ' + s.name);
  }

  function label(txt, col) {
    return '<text x="50" y="130" text-anchor="middle" font-family="Inter, sans-serif" font-weight="700" font-size="7.5" letter-spacing=".2" fill="' + col + '">' + txt + '</text>';
  }

  function specials(code) {
    var b;
    if (code === 'MJ') {
      b = frame('#fbefc6', '#a87a0a') +
        corners('<text x="11" y="26" font-family="Noto Serif, serif" font-weight="700" font-size="22" fill="#8a5a00">1</text>') +
        /* πλακίδιο με «ένα κύκλο» */
        '<circle cx="50" cy="68" r="27" fill="#b0261c"/><circle cx="50" cy="68" r="21" fill="#fbefc6"/>' +
        '<circle cx="50" cy="68" r="15" fill="#17795a"/><circle cx="50" cy="68" r="9" fill="#fbefc6"/>' +
        '<circle cx="50" cy="68" r="4.5" fill="#b0261c"/>' +
        label('MAH JONG', '#6b4500');
      return svgWrap(b, 'Mah Jong, αξία 1');
    }
    if (code === 'DOG') {
      b = frame('#ece0cd', '#6b4a2b') +
        corners('<text x="11" y="26" font-family="Noto Serif, serif" font-weight="700" font-size="21" fill="#5a3a1d">Σ</text>') +
        /* πατούσα */
        '<g fill="#6b4a2b"><ellipse cx="50" cy="82" rx="19" ry="15"/>' +
        '<ellipse cx="27" cy="62" rx="7" ry="10" transform="rotate(-20 27 62)"/>' +
        '<ellipse cx="42" cy="48" rx="7" ry="11" transform="rotate(-6 42 48)"/>' +
        '<ellipse cx="58" cy="48" rx="7" ry="11" transform="rotate(6 58 48)"/>' +
        '<ellipse cx="73" cy="62" rx="7" ry="10" transform="rotate(20 73 62)"/></g>' +
        label('ΣΚΥΛΟΣ', '#4a2f15');
      return svgWrap(b, 'Σκύλος (Dog)');
    }
    if (code === 'PHX') {
      b = frame('#fde6d3', '#c2410c') +
        corners('<text x="10" y="26" font-family="Noto Serif, serif" font-weight="700" font-size="21" fill="#b3380a">Φ</text>') +
        /* φοίνικας: ουρά με τρεις φλόγες, φτερά, κεφάλι */
        '<g>' +
        '<path d="M50 70 C40 88 40 104 50 118 C60 104 60 88 50 70Z" fill="#e8590c"/>' +
        '<path d="M50 70 C36 82 28 98 30 112 C42 104 50 90 50 70Z" fill="#f59f00"/>' +
        '<path d="M50 70 C64 82 72 98 70 112 C58 104 50 90 50 70Z" fill="#f59f00"/>' +
        '<path d="M50 76 C47 90 48 100 50 108 C52 100 53 90 50 76Z" fill="#fde6d3"/>' +
        '<path d="M48 66 C30 64 14 50 10 28 C26 34 40 40 49 52Z" fill="#c2410c"/>' +
        '<path d="M52 66 C70 64 86 50 90 28 C74 34 60 40 51 52Z" fill="#c2410c"/>' +
        '<path d="M47 58 C34 54 24 46 20 36 C32 40 41 44 48 52Z" fill="#f59f00"/>' +
        '<path d="M53 58 C66 54 76 46 80 36 C68 40 59 44 52 52Z" fill="#f59f00"/>' +
        '<circle cx="50" cy="52" r="9" fill="#e8590c"/><path d="M50 40 L46 32 L54 32Z" fill="#c2410c"/>' +
        '<path d="M58 52 L66 54 L58 57Z" fill="#7c2d12"/><circle cx="52" cy="50" r="1.8" fill="#fff"/></g>' +
        label('ΦΟΙΝΙΚΑΣ', '#8a2e07');
      return svgWrap(b, 'Φοίνικας (Phoenix), αξία −25 πόντοι');
    }
    if (code === 'DRG') {
      b = frame('#6b0f1e', '#f2c14e') +
        corners('<text x="10" y="26" font-family="Noto Serif, serif" font-weight="700" font-size="21" fill="#f2c14e">Δ</text>') +
        '<circle cx="50" cy="72" r="38" fill="#8f1b2d"/>' +
        /* σώμα δράκου σε S */
        '<path d="M26 112 C6 88 46 86 40 64 C36 48 60 46 62 36" fill="none" stroke="#f2c14e" stroke-width="8" stroke-linecap="round"/>' +
        '<path d="M26 112 C6 88 46 86 40 64 C36 48 60 46 62 36" fill="none" stroke="#6b0f1e" stroke-width="1.6" stroke-dasharray="1 7" stroke-linecap="round"/>' +
        '<path d="M62 36 L66 22 L74 30 L86 28 L80 38 L84 46 L72 44 L64 46Z" fill="#f2c14e"/>' +
        '<path d="M66 22 L62 12 M74 30 L80 20" stroke="#f2c14e" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="73" cy="35" r="2.4" fill="#6b0f1e"/>' +
        '<path d="M26 112 L16 120 L28 120Z" fill="#f2c14e"/>' +
        label('ΔΡΑΚΟΣ', '#f2c14e');
      return svgWrap(b, 'Δράκος (Dragon), αξία +25 πόντοι');
    }
    if (code === 'BACK') {
      b = '<rect x="1.5" y="1.5" width="97" height="147" rx="9" fill="#0f5a43" stroke="#e0b44c" stroke-width="2"/>' +
        '<rect x="7" y="7" width="86" height="136" rx="5" fill="none" stroke="#e0b44c" stroke-width="1.2"/>' +
        '<g stroke="#e0b44c" stroke-opacity=".45" stroke-width="1"><path d="M7 40 L93 110 M7 75 L93 145 M7 5 L93 75 M93 40 L7 110 M93 75 L7 145 M93 5 L7 75"/></g>' +
        '<circle cx="50" cy="75" r="19" fill="#0f5a43" stroke="#e0b44c" stroke-width="2"/>' +
        '<text x="50" y="82" text-anchor="middle" font-family="Noto Serif, serif" font-weight="700" font-size="22" fill="#e0b44c">T</text>';
      return svgWrap(b, 'Κλειστό φύλλο');
    }
    return null;
  }

  function cardHTML(tok) {
    var cls = 'tc', badge = '', t = tok;
    if (t.charAt(0) === '~') { cls += ' dim'; t = t.slice(1); }
    if (t.charAt(0) === '!') { cls += ' hi'; t = t.slice(1); }
    var eq = t.indexOf('=');
    if (eq > -1) { badge = '<span class="tc-badge">' + esc(t.slice(eq + 1)) + '</span>'; t = t.slice(0, eq); }
    var up = t.toUpperCase();
    var svg = null;
    if (up === 'MJ' || up === 'DOG' || up === 'PHX' || up === 'DRG' || up === 'BACK') {
      svg = specials(up);
    } else {
      var suit = t.charAt(0).toLowerCase();
      var rank = t.slice(1).toUpperCase();
      if (SUITS[suit]) svg = suitCard(suit, rank);
    }
    if (!svg) return '<span class="tc tc-err">?' + esc(tok) + '</span>';
    return '<span class="' + cls + '">' + svg + badge + '</span>';
  }

  function render(el) {
    var spec = el.getAttribute('data-cards');
    if (!spec || el.getAttribute('data-done')) return;
    var toks = spec.trim().split(/\s+/), out = '';
    toks.forEach(function (t) {
      if (t === '|') out += '<span class="hand-gap" aria-hidden="true"></span>';
      else out += cardHTML(t);
    });
    el.innerHTML = out;
    el.setAttribute('role', 'group');
    var lab = el.getAttribute('data-label');
    if (lab) el.setAttribute('aria-label', lab);
    el.setAttribute('data-done', '1');
  }

  function init() {
    if (!document.getElementById('s-jade')) {
      var d = document.createElement('div');
      d.innerHTML = SPRITE;
      document.body.insertBefore(d.firstChild, document.body.firstChild);
    }
    var els = document.querySelectorAll('[data-cards]');
    for (var i = 0; i < els.length; i++) render(els[i]);
  }

  window.TichuCards = { cardHTML: cardHTML, render: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
