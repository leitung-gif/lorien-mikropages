/* LORIEN Mikropages. Kein Fremdcode, keine Messung, keine Cookies.
   Drei Aufgaben: Fragen auswerten, rechnen, Anfrage behandeln. Aller Text steht ohne dieses Skript im HTML. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function chf(n) {
    var v = Math.round(n), minus = v < 0;
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
    return (minus ? 'minus CHF ' : 'CHF ') + s;
  }
  function zahl(id) {
    var el = document.getElementById(id);
    if (!el || el.value === '') return null;
    var v = parseFloat(el.value);
    return isFinite(v) && v >= 0 ? v : null;
  }

  /* Fragen: Auswertung nur dort, wo die Seite eine mitgibt (data-texte) */
  var ausw = $('#auswertung');
  if (ausw) {
    var texte = JSON.parse(ausw.getAttribute('data-texte'));
    var gruppen = $$('[data-fragen] fieldset');
    document.addEventListener('change', function (ev) {
      if (!ev.target.matches('[data-fragen] input[type=radio]')) return;
      var gewaehlt = $$('[data-fragen] input:checked');
      if (gewaehlt.length < gruppen.length) { ausw.textContent = ''; return; }
      var n = gewaehlt.reduce(function (a, i) { return a + (parseInt(i.getAttribute('data-w'), 10) || 0); }, 0);
      var t = n === 0 ? texte.null : (n === 1 ? texte.eins : (n <= texte.grenze ? texte.wenig : texte.viel));
      ausw.textContent = t.replace('{n}', ['Keiner', 'Einer', 'Zwei', 'Drei', 'Vier'][n] || String(n));
    });
  }

  /* Rechner */
  var rechner = $('[data-rechner]');
  if (rechner) {
    var typ = rechner.getAttribute('data-rechner');
    var aus = $('#rechner-ergebnis');
    var leer = aus.textContent;
    var rechne = {
      liquiditaet: function () {
        var k = zahl('r-kontostand'), ein = zahl('r-ein'), ab = zahl('r-aus'), lohn = zahl('r-lohn');
        var zeilen = $$('#rechner-zeilen tr');
        if (k === null || ein === null || ab === null || lohn === null) {
          zeilen.forEach(function (tr) { tr.className = ''; $$('td', tr).forEach(function (td) { td.textContent = ''; }); });
          return leer;
        }
        var stand = k, erste = 0;
        zeilen.forEach(function (tr, i) {
          var w = i + 1, raus = ab + (w % 4 === 0 ? lohn : 0);
          stand = stand + ein - raus;
          var td = $$('td', tr);
          td[0].textContent = chf(ein); td[1].textContent = chf(raus); td[2].textContent = chf(stand);
          tr.className = (w % 4 === 0 ? 'lohn ' : '') + (stand < 0 ? 'rot' : '');
          if (stand < 0 && !erste) erste = w;
        });
        return erste ? 'In Woche ' + erste + ' reicht das Geld nicht mehr. Bis dahin bleibt Zeit zu handeln.'
                     : 'Das Geld reicht 13 Wochen. Am Ende stehen ' + chf(stand) + ' auf dem Konto.';
      },
      marge: function () {
        var m = zahl('r-marge'), p = zahl('r-plus');
        if (m === null || p === null || m <= 0 || p <= 0 || m > 100) return leer;
        var darf = p / (m + p) * 100;
        return 'Sie dürfen bis zu ' + darf.toFixed(1).replace('.0', '') + ' Prozent Ihres Absatzes verlieren und stehen gleich da wie heute.';
      },
      klumpen: function () {
        var u = zahl('r-umsatz'), g = zahl('r-gross'), f = zahl('r-fix');
        if (u === null || g === null || f === null || u <= 0 || g > u) return leer;
        var anteil = g / u * 100, rest = u - g;
        var t = 'Ihr grösster Kunde macht ' + Math.round(anteil) + ' Prozent des Umsatzes. Geht er, bleiben ' + chf(rest) + '.';
        return t + (rest < f ? ' Das deckt Ihre Fixkosten von ' + chf(f) + ' nicht mehr.' : ' Ihre Fixkosten von ' + chf(f) + ' sind damit noch gedeckt, bevor Material und Löhne bezahlt sind.');
      },
      breakeven: function () {
        var mi = zahl('r-miete'), f = zahl('r-fix'), db = zahl('r-db'), j = zahl('r-jahre');
        if (mi === null || f === null || db === null || j === null || db <= 0) return leer;
        var n = Math.ceil((mi + f) / db);
        return 'Der Standort trägt sich ab ' + n + ' Kunden oder Aufträgen im Monat. Mit der Unterschrift verpflichten Sie sich zu ' + chf(mi * 12 * j) + ' Miete.';
      }
    };
    rechner.addEventListener('input', function () { aus.textContent = rechne[typ](); });
  }

  /* Anfrage */
  var form = $('#anfrage-form');
  if (form) {
    var status = $('#anfrage-status');
    var geladen = form.elements.geladen;
    if (geladen) geladen.value = String(Date.now());
    var pflicht = ['name', 'email', 'message'];
    function pruefe(name) {
      var el = form.elements[name], ok = el.value.trim() !== '';
      if (ok && name === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim());
      var f = document.getElementById('f-' + name + '-fehler');
      el.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (f) f.hidden = ok;
      return ok;
    }
    pflicht.forEach(function (n) {
      form.elements[n].addEventListener('input', function () { if (form.elements[n].hasAttribute('aria-invalid')) pruefe(n); });
    });
    function sag(text, art) { status.textContent = text; status.setAttribute('data-art', art); }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var falsch = pflicht.filter(function (n) { return !pruefe(n); });
      if (falsch.length) { form.elements[falsch[0]].focus(); return; }
      if (form.elements.website.value) return;                       // Honigtopf
      var daten = {};
      $$('input, textarea, select', form).concat($$('input[form="anfrage-form"]:checked')).forEach(function (el) {
        if (!el.name || el.name === 'website') return;
        if (el.type === 'radio' && !el.checked) return;
        daten[el.name] = el.value;
      });
      if (form.getAttribute('data-modus') !== 'live') {
        /* Zielweg offen: nichts wird gesendet, und die Seite sagt es. */
        sag('Diese Seite ist eine Vorschau. Ihre Anfrage wurde nicht gesendet. Schreiben Sie an sinan@lorien.group oder rufen Sie an: +41 62 552 00 56.', 'ok');
        return;
      }
      var knopf = $('button[type=submit]', form);
      knopf.disabled = true;
      fetch(form.getAttribute('action'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(daten) })
        .then(function (r) { return r.json().then(function (j) { return r.ok && j && j.success === true; }); })
        .then(function (ok) {
          if (!ok) throw new Error('nicht bestätigt');
          form.reset();
          sag('Ihre Anfrage ist bei mir. Ich melde mich persönlich.', 'ok');
          if (window.lorienAnfrageGesendet) window.lorienAnfrageGesendet(document.body.getAttribute('data-seite'));
        })
        .catch(function () {
          sag('Die Anfrage ging nicht durch. Schreiben Sie an sinan@lorien.group oder rufen Sie an: +41 62 552 00 56.', 'fehler');
        })
        .then(function () { knopf.disabled = false; });
    });
  }
})();
