'use strict';
/* ===================== Eintrag hinzufügen / bearbeiten ===================== */
function openAdd(tx, pre = {}) {
  const st = {
    type: tx ? tx.type : (pre.type || S.settings.lastType || 'exp'),
    amt: tx ? String(tx.amt).replace('.', ',') : '',
    cat: tx ? tx.cat : null,
    acc: tx ? tx.acc : S.settings.lastAcc,
    date: tx ? tx.date : today(), note: tx ? (tx.note || '') : '',
  };
  if (!S.accounts.some(a => a.id === st.acc)) st.acc = S.accounts[0].id;
  const el = openSheet(`
    <div class="seg" id="a-type"><button data-t="exp">Ausgabe</button><button data-t="inc">Einnahme</button></div>
    <div class="amt" id="a-amt-box"><span class="cur">CHF</span><span id="a-amt" class="amt-v"></span></div>
    <div class="scroll"><div class="cats" id="a-cats"></div>
    <div class="more hidden" id="a-more">
      <label class="f">Notiz<input id="a-note" maxlength="80" placeholder="optional" value="${esc(st.note)}"></label>
      <label class="f">Datum<input id="a-date" type="date" value="${st.date}"></label>
      <div class="f">Konto<div class="chips" id="a-accs"></div></div>
    </div>
    <button class="link center" id="a-toggle">＋ Notiz · Datum · Konto</button></div>
    <div class="pad-k" id="a-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map(k => `<button data-k="${k}" aria-label="${k === '⌫' ? 'Löschen' : k}">${k}</button>`).join('')}</div>
    ${tx ? `<div class="btnrow"><button class="btn danger" id="a-del">Löschen</button><button class="btn" id="a-save">Speichern</button></div>` : ''}`, { cls: 'add' });

  const amtEl = $('#a-amt', el);
  const drawAmt = () => { amtEl.textContent = st.amt || '0'; amtEl.classList.toggle('dim', !st.amt); };
  const drawType = () => {
    $$('#a-type button', el).forEach(b => b.classList.toggle('on', b.dataset.t === st.type));
    el.querySelector('.amt').classList.toggle('inc', st.type === 'inc');
    const cats = recentCats(st.type);
    if (st.cat && !cats.some(c => c.id === st.cat)) st.cat = null;
    $('#a-cats', el).innerHTML = cats.map(c => `<button class="cat ${st.cat === c.id ? 'on' : ''}" data-c="${esc(c.id)}" style="--c:${esc(c.color)}"><span>${esc(c.icon)}</span><small>${esc(c.name)}</small></button>`).join('');
  };
  const drawAccs = () => { $('#a-accs', el).innerHTML = S.accounts.map(a => `<button class="chip btn-chip ${st.acc === a.id ? 'on' : ''}" data-a="${a.id}">${esc(a.name)}</button>`).join(''); };
  drawAmt(); drawType(); drawAccs();

  const key = k => {
    if (k === '⌫') st.amt = st.amt.slice(0, -1);
    else if (k === ',' || k === '.') { if (!st.amt.includes(',')) st.amt = (st.amt || '0') + ','; }
    else if (/^\d$/.test(k)) {
      const [i, d] = st.amt.split(',');
      if (d !== undefined ? d.length < 2 : (i.length < 7 && !(i === '0'))) st.amt += k;
      else if (i === '0' && d === undefined) st.amt = k;
    }
    drawAmt();
  };
  const commit = catId => {
    const amt = parseAmt(st.amt);
    if (!(amt > 0)) { $('#a-amt-box', el).classList.remove('shake'); void el.offsetWidth; $('#a-amt-box', el).classList.add('shake'); toast('Bitte zuerst einen Betrag eingeben', { tone: 'warn' }); return; }
    if (!catId) { toast('Bitte eine Kategorie wählen', { tone: 'warn' }); return; }
    const date = $('#a-date', el).value || today();
    const note = $('#a-note', el).value.trim();
    if (tx) {
      tx = S.tx.find(x => x.id === tx.id);
      if (!tx) { el.close(); return toast('Eintrag existiert nicht mehr (Sync?)', { tone: 'warn' }); }
      if (note && tx.cat !== catId) S.settings.learn[learnKey(note)] = catId;
      Object.assign(tx, { type: st.type, amt, cat: catId, acc: st.acc, date, note });
    } else S.tx.push({ id: uid(), type: st.type, amt, cat: catId, acc: st.acc, date, note });
    S.settings.lastAcc = st.acc; S.settings.lastType = st.type;
    if (!tx) markEntry();
    save(); el.close();
    App.rerender();
    if (!tx) afterAdd(catId, st.type, date);
  };

  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) { st.type = b.dataset.t; drawType(); }
    else if (b.dataset.k) key(b.dataset.k);
    else if (b.dataset.c) { st.cat = b.dataset.c; if (tx) drawType(); else commit(b.dataset.c); }
    else if (b.dataset.a) { st.acc = b.dataset.a; drawAccs(); }
    else if (b.id === 'a-toggle') { $('#a-more', el).classList.toggle('hidden'); b.textContent = $('#a-more', el).classList.contains('hidden') ? '＋ Notiz · Datum · Konto' : '− Weniger'; }
    else if (b.id === 'a-save') commit(st.cat);
    else if (b.id === 'a-del') { el.close(); removeTx(tx); }
  });
  if (tx) { $('#a-more', el).classList.remove('hidden'); $('#a-toggle', el).style.display = 'none'; }
  // Hardware-Tastatur (PC)
  const kd = e => {
    if (el.closed || topSheet() !== el || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (/^[0-9]$/.test(e.key) || e.key === ',' || e.key === '.') key(e.key);
    else if (e.key === 'Backspace') key('⌫');
    else if (e.key === 'Escape') el.close();
  };
  document.addEventListener('keydown', kd);
  const obs = new MutationObserver(() => { if (!document.body.contains(el)) { document.removeEventListener('keydown', kd); obs.disconnect(); } });
  obs.observe($('#sheets'), { childList: true });
}

function afterAdd(catId, type, date) {
  const st = streak();
  if (type === 'exp' && S.budgets[catId] > 0 && date.slice(0, 7) === curYM()) {
    const sp = spentByCat(curYM())[catId] || 0, b = S.budgets[catId], name = catById(catId).name;
    if (sp > b) { toast(`Budget «${name}» überschritten (${chf0(sp - b)} drüber)`, { tone: 'warn', ms: 4000 }); return; }
    if (sp >= b * 0.8) { toast(`Achtung: ${pct(sp / b * 100)} vom Budget «${name}» verbraucht`, { tone: 'warn', ms: 4000 }); return; }
  }
  const sk = 'st' + st + '_' + today();
  if ([3, 7, 14, 30, 50, 100].includes(st) && !S.settings[sk]) { S.settings[sk] = 1; persistRaw(); toast(`🔥 ${st} Tage Streak! Weiter so.`, { tone: 'win' }); }
  else toast('Gespeichert ✓');
}

function removeTx(t) {
  const i = S.tx.findIndex(x => x.id === t.id); if (i < 0) return;
  const copy = S.tx.splice(i, 1)[0];
  if (copy.rec) { /* Wiederkehrende Buchung gelöscht: nächste Monate bleiben unberührt */ }
  save(); App.rerender();
  toast('Eintrag gelöscht', { action: 'Rückgängig', onAction: () => { S.tx.splice(Math.min(i, S.tx.length), 0, copy); save(); App.rerender(); } });
}

/* Lern-Schlüssel für automatische Kategorien */
const STOP = new Set(['zahlung', 'kartenzahlung', 'twint', 'debit', 'mastercard', 'visa', 'belastung', 'gutschrift', 'zahlungsauftrag', 'dauerauftrag', 'online', 'einkauf', 'payment', 'purchase', 'card', 'transfer', 'ebanking', 'e-banking', 'vom', 'von', 'the', 'und']);
function learnKey(desc) {
  const w = String(desc).toLowerCase().replace(/[^a-zäöüéèàç\s]/g, ' ').split(/\s+/).filter(x => x.length >= 4 && !STOP.has(x));
  return w[0] || '';
}

/* ===================== Formular-Helfer ===================== */
const field = (label, input, cls = '') => `<label class="f ${cls}">${label}${input}</label>`;
const ICONS = ['🎯', '📱', '💻', '🎮', '🎧', '✈️', '🏖️', '🚗', '🛴', '🏍️', '👟', '⚽', '🎸', '📷', '🏠', '🛟', '🎓', '🎁', '💍', '💰'];
const COLORS = ['#00e5ff', '#19f5c6', '#26de81', '#ffd23f', '#ff9f43', '#ff6b81', '#ff2d95', '#a55eea', '#45aaf2', '#8395c4'];
const catOpts = (type, sel) => S.cats.filter(c => c.type === type).map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
const accOpts = sel => S.accounts.map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
const val = (el, s) => $(s, el).value;
function numVal(el, s) { return parseAmt(val(el, s)); }

/* ===================== Budget ===================== */
function openBudget(id) {
  const c = catById(id), cur = S.budgets[id] || '';
  const el = openSheet(`<h3>${c.icon} ${esc(c.name)}</h3><p class="muted">Monatslimit festlegen</p>
    ${field('Limit pro Monat (CHF)', `<input id="b-v" type="number" inputmode="decimal" min="0" step="5" value="${cur}" placeholder="z. B. 150">`)}
    <div class="chips pad">${[50, 100, 150, 200, 300].map(v => `<button class="chip btn-chip" data-v="${v}">${v}</button>`).join('')}</div>
    <div class="btnrow">${cur ? '<button class="btn danger" id="b-del">Entfernen</button>' : ''}<button class="btn" id="b-ok">Speichern</button></div>`);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) $('#b-v', el).value = b.dataset.v;
    if (b.id === 'b-ok') { const v = numVal(el, '#b-v'); if (!(v > 0)) return toast('Bitte einen Betrag grösser als 0 eingeben', { tone: 'warn' }); S.budgets[id] = v; save(); el.close(); App.rerender(); toast('Budget gespeichert ✓'); }
    if (b.id === 'b-del') { delete S.budgets[id]; save(); el.close(); App.rerender(); }
  });
}

/* ===================== Wiederkehrende Posten ===================== */
function openRec(id) {
  const r = id ? S.rec.find(x => x.id === id) : null;
  const st = { type: r ? r.type : 'exp' };
  const el = openSheet(`<h3>${r ? 'Posten bearbeiten' : 'Wiederkehrender Posten'}</h3>
    <div class="seg" id="r-type"><button data-t="exp">Ausgabe</button><button data-t="inc">Einnahme</button></div>
    ${field('Name', `<input id="r-name" maxlength="40" placeholder="z. B. Handy-Abo" value="${esc(r ? r.name : '')}">`)}
    ${field('Betrag (CHF)', `<input id="r-amt" type="number" inputmode="decimal" min="0" step="0.05" value="${r ? r.amt : ''}">`)}
    <div class="two">${field('Kategorie', `<select id="r-cat"></select>`)}${field('Konto', `<select id="r-acc">${accOpts(r ? r.acc : S.settings.lastAcc)}</select>`)}</div>
    ${field('Tag im Monat', `<input id="r-day" type="number" inputmode="numeric" min="1" max="31" value="${r ? r.day : 25}">`)}
    <p class="fine">Wird jeden Monat automatisch als Eintrag erfasst.</p>
    <div class="btnrow">${r ? '<button class="btn danger" id="r-del">Löschen</button>' : ''}<button class="btn" id="r-ok">Speichern</button></div>`);
  const draw = () => { $$('#r-type button', el).forEach(b => b.classList.toggle('on', b.dataset.t === st.type)); $('#r-cat', el).innerHTML = catOpts(st.type, r && r.type === st.type ? r.cat : null); };
  draw();
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) { st.type = b.dataset.t; draw(); }
    if (b.id === 'r-del') { if (confirm('Posten löschen? Bereits eingetragene Buchungen bleiben bestehen.')) { S.rec = S.rec.filter(x => x.id !== id); save(); el.close(); App.rerender(); } }
    if (b.id === 'r-ok') {
      const name = val(el, '#r-name').trim(), amt = numVal(el, '#r-amt'), day = Math.round(+val(el, '#r-day'));
      if (!name) return toast('Bitte einen Namen eingeben', { tone: 'warn' });
      if (!(amt > 0)) return toast('Betrag muss grösser als 0 sein', { tone: 'warn' });
      if (!(day >= 1 && day <= 31)) return toast('Tag zwischen 1 und 31 wählen', { tone: 'warn' });
      const data = { name, amt, type: st.type, cat: val(el, '#r-cat'), acc: val(el, '#r-acc'), day };
      if (r) Object.assign(r, data); else S.rec.push({ id: uid(), ...data, last: addMonths(curYM(), -1) });
      applyRecurring(); save(); el.close(); App.rerender(); toast('Gespeichert ✓');
    }
  });
}

/* ===================== Sparziele ===================== */
function openGoal(id) {
  const g = id ? S.goals.find(x => x.id === id) : null;
  let icon = g ? g.icon : ICONS[0];
  const defDate = ymd(new Date(new Date().getFullYear() + 1, new Date().getMonth(), 28));
  const el = openSheet(`<h3>${g ? 'Ziel bearbeiten' : 'Neues Sparziel'}</h3>
    ${field('Name', `<input id="g-name" maxlength="40" placeholder="z. B. Neues iPhone" value="${esc(g ? g.name : '')}">`)}
    <div class="f">Icon<div class="icons" id="g-icons">${ICONS.map(i => `<button data-i="${i}" class="${i === icon ? 'on' : ''}">${i}</button>`).join('')}</div></div>
    <div class="two">${field('Zielbetrag (CHF)', `<input id="g-t" type="number" inputmode="decimal" min="1" step="10" value="${g ? g.target : ''}">`)}${field('Wunschdatum', `<input id="g-d" type="date" value="${g ? g.date : defDate}">`)}</div>
    <p class="fine" id="g-hint"></p>
    <div class="btnrow">${g ? '<button class="btn danger" id="g-del">Löschen</button>' : ''}<button class="btn" id="g-ok">Speichern</button></div>`);
  const hint = () => {
    const t = numVal(el, '#g-t'), d = val(el, '#g-d');
    $('#g-hint', el).textContent = t > 0 && d ? `→ ca. ${chf0(Math.ceil(Math.max(0, t - (g ? goalSaved(g) : 0)) / Math.max(1, monthsBetween(curYM(), d.slice(0, 7)))))} pro Monat` : '';
  };
  el.addEventListener('input', hint); hint();
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) { icon = b.dataset.i; $$('#g-icons button', el).forEach(x => x.classList.toggle('on', x === b)); }
    if (b.id === 'g-del') { if (confirm('Ziel löschen? Die Einzahlungen bleiben als Einträge bestehen.')) { S.tx.forEach(t => { if (t.goal === id) delete t.goal; }); S.goals = S.goals.filter(x => x.id !== id); save(); el.close(); App.rerender(); } }
    if (b.id === 'g-ok') {
      const name = val(el, '#g-name').trim(), target = numVal(el, '#g-t'), date = val(el, '#g-d');
      if (!name) return toast('Bitte einen Namen eingeben', { tone: 'warn' });
      if (!(target > 0)) return toast('Zielbetrag muss grösser als 0 sein', { tone: 'warn' });
      if (!date) return toast('Bitte ein Wunschdatum wählen', { tone: 'warn' });
      if (g) Object.assign(g, { name, target, date, icon }); else S.goals.push({ id: uid(), name, target, date, icon });
      save(); el.close(); App.rerender(); toast('Ziel gespeichert ✓');
    }
  });
}

function openDeposit(id) {
  const g = S.goals.find(x => x.id === id), n = goalNeed(g);
  const el = openSheet(`<h3>${esc(g.icon)} ${esc(g.name)}</h3><p class="muted">${chf0(goalSaved(g))} von ${chf0(g.target)} gespart</p>
    ${field('Einzahlung (CHF)', `<input id="d-v" type="number" inputmode="decimal" min="0" step="1" placeholder="0" value="${n.left > 0 ? Math.ceil(n.perMonth) : ''}">`)}
    <div class="chips pad">${[10, 20, 50, 100].map(v => `<button class="chip btn-chip" data-v="${v}">${v}</button>`).join('')}</div>
    ${field('Von Konto', `<select id="d-acc">${accOpts(S.settings.lastAcc)}</select>`)}
    <button class="btn wide" id="d-ok">Einzahlen</button>`);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) $('#d-v', el).value = b.dataset.v;
    if (b.id === 'd-ok') {
      const v = numVal(el, '#d-v');
      if (!(v > 0)) return toast('Bitte einen Betrag grösser als 0 eingeben', { tone: 'warn' });
      const before = goalSaved(g) / g.target;
      S.tx.push({ id: uid(), type: 'exp', amt: v, cat: SAVE_CAT, acc: val(el, '#d-acc'), date: today(), note: 'Sparziel: ' + g.name, goal: g.id });
      markEntry(); save(); el.close(); App.rerender();
      const after = goalSaved(g) / g.target;
      if (after >= 1 && before < 1) toast(`🎉 Ziel «${g.name}» erreicht!`, { tone: 'win', ms: 4500 });
      else { const ms = [.75, .5, .25].find(x => before < x && after >= x); toast(ms ? `✨ ${ms * 100} % von «${g.name}» geschafft!` : 'Einzahlung gespeichert ✓', { tone: ms ? 'win' : '' }); }
    }
  });
}

/* ===================== Anlagen ===================== */
function openAsset(id) {
  const a = id ? S.assets.find(x => x.id === id) : null;
  const el = openSheet(`<h3>${a ? esc(a.name) : 'Anlage hinzufügen'}</h3>
    ${a ? '' : field('Name', `<input id="s-name" maxlength="40" placeholder="z. B. 3a bei VIAC">`)}
    ${a ? '' : field('Art', `<select id="s-kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select>`)}
    <div class="two">${field('Aktueller Wert (CHF)', `<input id="s-v" type="number" inputmode="decimal" min="0" step="1" value="${a ? assetValue(a) : ''}">`)}${field('Stand per', `<input id="s-d" type="date" value="${today()}">`)}</div>
    ${a ? `<details class="fine"><summary>Verlauf (${a.hist.length})</summary>${a.hist.slice().reverse().map(h => `<div class="hrow"><span>${h.d.split('-').reverse().join('.')}</span><b>${chf(h.v)}</b></div>`).join('')}</details>` : ''}
    <div class="btnrow">${a ? '<button class="btn danger" id="s-del">Löschen</button>' : ''}<button class="btn" id="s-ok">${a ? 'Wert aktualisieren' : 'Speichern'}</button></div>`);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 's-del') { if (confirm('Anlage samt Verlauf löschen?')) { S.assets = S.assets.filter(x => x.id !== id); save(); el.close(); App.rerender(); } }
    if (b.id === 's-ok') {
      const v = numVal(el, '#s-v'), d = val(el, '#s-d') || today();
      if (!(v >= 0)) return toast('Bitte einen gültigen Wert eingeben (nicht negativ)', { tone: 'warn' });
      let t = a;
      if (!t) {
        const name = val(el, '#s-name').trim(); if (!name) return toast('Bitte einen Namen eingeben', { tone: 'warn' });
        t = { id: uid(), name, kind: val(el, '#s-kind'), hist: [] }; S.assets.push(t);
      }
      t.hist = t.hist.filter(h => h.d !== d).concat({ d, v }).sort((x, y) => x.d.localeCompare(y.d));
      save(); el.close(); App.rerender(); toast('Gespeichert ✓');
    }
  });
}

/* ===================== Monatsrückblick ===================== */
function openReview(m) {
  if (!m) { const prev = addMonths(curYM(), -1); m = monthTx(prev).length && +today().slice(8) <= 10 ? prev : curYM(); }
  const s = sums(m), p = sums(addMonths(m, -1)), q = quote(s), by = spentByCat(m);
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  const big = monthTx(m).filter(t => t.type === 'exp' && t.cat !== SAVE_CAT).sort((a, b) => b.amt - a.amt)[0];
  const bs = Object.keys(S.budgets), ok = bs.filter(k => (by[k] || 0) <= S.budgets[k]).length;
  const diff = p.spent > 0 ? (s.spent / p.spent - 1) * 100 : null;
  const el = openSheet(`<div class="review"><div class="lbl">Monatsrückblick</div><h3>${monthLabel(m)}</h3>
    <div class="rv-grid"><div><span>Einnahmen</span><b class="pos">${cnt(s.inc, 'chf0')}</b></div><div><span>Ausgaben</span><b class="neg">${cnt(s.exp, 'chf0')}</b></div>
    <div><span>Gespart</span><b>${cnt(Math.max(0, s.saved), 'chf0')}</b></div><div><span>Sparquote</span><b>${q === null ? '–' : cnt(q, 'pct')}</b></div></div>
    <ul class="rv-list">
      ${top ? `<li>${catById(top[0]).icon} Grösste Kategorie: <b>${esc(catById(top[0]).name)}</b> (${chf0(top[1])})</li>` : ''}
      ${big ? `<li>💸 Grösste Ausgabe: <b>${chf(big.amt)}</b> ${esc(big.note || catById(big.cat).name)}</li>` : ''}
      ${diff !== null ? `<li>${diff <= 0 ? '📉' : '📈'} ${Math.abs(Math.round(diff))} % ${diff <= 0 ? 'weniger' : 'mehr'} ausgegeben als im Vormonat</li>` : ''}
      ${bs.length ? `<li>${ok === bs.length ? '🏆' : '🎯'} ${ok} von ${bs.length} Budgets eingehalten</li>` : ''}
      <li>🔥 Streak: <b>${streak()}</b> Tage</li></ul>
    ${!s.inc && !s.exp ? '<p class="muted">In diesem Monat gibt es noch keine Daten.</p>' : ''}
    <button class="btn wide" id="rv-ok">Weiter so 💪</button></div>`);
  runCounters(el);
  $('#rv-ok', el).onclick = el.close;
}

/* ===================== Kategorien ===================== */
function openCats() {
  const el = openSheet(`<h3>Kategorien</h3><div id="cl"></div><button class="btn ghost wide" id="c-new">＋ Neue Kategorie</button>`, { cls: 'tall' });
  const draw = () => { $('#cl', el).innerHTML = ['exp', 'inc'].map(t => `<div class="sect">${t === 'exp' ? 'Ausgaben' : 'Einnahmen'}</div><div class="card list">${S.cats.filter(c => c.type === t).map(c => `<button class="txr" data-id="${c.id}">${catDot(c)}<div class="txr-m"><b>${esc(c.name)}</b></div><span class="link">Ändern</span></button>`).join('')}</div>`).join(''); };
  draw();
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'c-new') editCat(null, draw);
    else if (b.dataset.id) editCat(b.dataset.id, draw);
  });
}
function editCat(id, done) {
  const c = id ? S.cats.find(x => x.id === id) : null;
  const st = { type: c ? c.type : 'exp', color: c ? c.color : COLORS[0] };
  const isDef = c && DEF_CATS.some(d => d.id === c.id);
  const el = openSheet(`<h3>${c ? 'Kategorie ändern' : 'Neue Kategorie'}</h3>
    ${c ? '' : '<div class="seg" id="k-type"><button data-t="exp">Ausgabe</button><button data-t="inc">Einnahme</button></div>'}
    <div class="two">${field('Icon (Emoji)', `<input id="k-i" maxlength="4" value="${esc(c ? c.icon : '🏷️')}" class="emoji">`)}${field('Name', `<input id="k-n" maxlength="30" value="${esc(c ? c.name : '')}">`)}</div>
    <div class="f">Farbe<div class="icons" id="k-col">${COLORS.map(x => `<button data-col="${x}" class="${x === st.color ? 'on' : ''}" style="background:${x}"></button>`).join('')}</div></div>
    <div class="btnrow">${c && !isDef ? '<button class="btn danger" id="k-del">Löschen</button>' : ''}<button class="btn" id="k-ok">Speichern</button></div>`);
  const dt = () => $$('#k-type button', el).forEach(b => b.classList.toggle('on', b.dataset.t === st.type)); dt();
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) { st.type = b.dataset.t; dt(); }
    if (b.dataset.col) { st.color = b.dataset.col; $$('#k-col button', el).forEach(x => x.classList.toggle('on', x === b)); }
    if (b.id === 'k-del') {
      const used = S.tx.some(t => t.cat === id);
      if (confirm(used ? 'Kategorie löschen? Bestehende Einträge werden zu «Sonstiges».' : 'Kategorie löschen?')) {
        const fb = c.type === 'exp' ? 'sonst_exp' : 'sonst_inc';
        S.tx.forEach(t => { if (t.cat === id) t.cat = fb; }); S.rec.forEach(t => { if (t.cat === id) t.cat = fb; });
        delete S.budgets[id]; S.cats = S.cats.filter(x => x.id !== id); save(); el.close(); done(); App.rerender();
      }
    }
    if (b.id === 'k-ok') {
      const name = val(el, '#k-n').trim(), icon = val(el, '#k-i').trim() || '🏷️';
      if (!name) return toast('Bitte einen Namen eingeben', { tone: 'warn' });
      if (c) Object.assign(c, { name, icon, color: st.color }); else S.cats.push({ id: 'c' + uid(), name, icon, color: st.color, type: st.type });
      save(); el.close(); done(); App.rerender();
    }
  });
}

/* ===================== Einstellungen ===================== */
const SQL = `create table if not exists snapshots (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table snapshots enable row level security;
create policy "own row" on snapshots for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);`;

function openSettings() {
  const c = sync.cfg(), on = c && c.session;
  const el = openSheet(`<h3>Einstellungen</h3>
    <div class="sect">Konten</div>
    ${S.accounts.map(a => `<div class="two acc-e"><label class="f">Name<input data-an="${a.id}" maxlength="20" value="${esc(a.name)}"></label><label class="f">Startguthaben<input data-as="${a.id}" type="number" inputmode="decimal" step="0.05" value="${a.start}"></label></div>`).join('')}
    <p class="fine">Startguthaben = Kontostand, bevor du angefangen hast, Einträge zu erfassen. Neobank z. B. in «Revolut», «Neon» oder «Yuh» umbenennen.</p>
    <div class="sect">Sparziel</div>
    <label class="rng">Ziel-Sparquote <b id="st-v">${S.settings.saveTarget} %</b><input type="range" id="st-r" min="0" max="80" value="${S.settings.saveTarget}"></label>
    <button class="btn ghost wide" id="st-cats">Kategorien verwalten</button>
    <div class="sect">Sync (Handy ↔ PC)</div>
    <div id="sync-box">${syncForm(c)}</div>
    <div class="sect">Daten</div>
    <div class="btnrow wrap"><button class="btn ghost" id="x-json">Backup (JSON)</button><button class="btn ghost" id="x-csv">Umsätze (CSV)</button></div>
    <button class="btn ghost wide" id="x-imp">Backup wiederherstellen (JSON)</button><input type="file" id="x-file" accept=".json,application/json" hidden>
    <button class="btn danger wide" id="x-reset">Alle Daten löschen</button>
    <p class="fine">Version 1.0 · Daten liegen auf deinem Gerät${on ? ' und in deinem Konto' : ''}.</p>`, { cls: 'tall' });
  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.an) { const a = accById(t.dataset.an); a.name = t.value.trim() || a.name; save(); }
    if (t.dataset.as) { const a = accById(t.dataset.as); const v = parseFloat(t.value); a.start = isFinite(v) ? v : 0; save(); }
    if (t.id === 'st-r') { S.settings.saveTarget = +t.value; $('#st-v', el).textContent = t.value + ' %'; save(); }
  });
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'st-cats') openCats();
    if (b.id === 'x-json') download(`finanzen-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json');
    if (b.id === 'x-csv') exportCsv();
    if (b.id === 'x-imp') $('#x-file', el).click();
    if (b.id === 'x-reset' && confirm('Wirklich ALLE Daten löschen' + (sync.cfg() && sync.cfg().session ? ' – auch die Sicherung in deinem Cloud-Konto und auf deinen anderen Geräten' : ' auf diesem Gerät') + '? Das kann nicht rückgängig gemacht werden (exportiere vorher ein Backup).')) {
      const cfg = sync.cfg(); S = defState(); save(); if (cfg) { /* Konto bleibt verbunden, Cloud-Stand wird überschrieben */ } el.close(); App.start();
    }
    if (b.dataset.sync) await syncAction(b.dataset.sync, el);
  });
  $('#x-file', el).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.tx) || !Array.isArray(d.accounts)) throw 0; if (!confirm('Aktuelle Daten durch dieses Backup ersetzen?')) return; S = normalize(d); save(); el.close(); App.start(); toast('Backup wiederhergestellt ✓'); }
    catch (err) { toast('Das ist keine gültige Backup-Datei', { tone: 'warn' }); }
  });
}
function syncForm(c) {
  if (c && c.session) return `<p class="muted">Verbunden als <b>${esc(c.email)}</b></p><div class="btnrow wrap"><button class="btn" data-sync="now">Jetzt abgleichen</button><button class="btn ghost" data-sync="out">Abmelden</button></div>`;
  return `<p class="fine">Optional: Speichere deine Daten in deinem eigenen Cloud-Konto (Supabase, gratis). Einrichtung in der README.</p>
    ${field('Projekt-URL', `<input id="sy-url" placeholder="https://xxxx.supabase.co" value="${esc(c ? c.url : '')}" autocapitalize="off">`)}
    ${field('Anon-Key', `<input id="sy-key" placeholder="eyJ…" value="${esc(c ? c.key : '')}" autocapitalize="off">`)}
    <div class="two">${field('E-Mail', `<input id="sy-mail" type="email" autocomplete="username" value="${esc(c ? c.email || '' : '')}">`)}${field('Passwort', `<input id="sy-pw" type="password" autocomplete="current-password">`)}</div>
    <div class="btnrow wrap"><button class="btn" data-sync="in">Anmelden</button><button class="btn ghost" data-sync="up">Registrieren</button></div>
    <details class="fine"><summary>SQL für Supabase</summary><pre>${esc(SQL)}</pre></details>`;
}
async function syncAction(a, el) {
  const box = $('#sync-box', el);
  try {
    if (a === 'out') { sync.setCfg(null); box.innerHTML = syncForm(null); toast('Abgemeldet'); return; }
    if (a === 'now') { const r = await sync.run(false); toast(r === 'pulled' ? 'Daten aus Konto geladen' : r === 'pushed' ? 'In Konto gespeichert ✓' : 'Alles aktuell ✓'); return; }
    const url = val(el, '#sy-url'), key = val(el, '#sy-key').trim(), mail = val(el, '#sy-mail').trim(), pw = val(el, '#sy-pw');
    if (!/^https:\/\/.+/.test(url.trim()) || !key || !mail || pw.length < 6) return toast('Bitte URL (https://…), Key, E-Mail und Passwort (min. 6 Zeichen) eingeben', { tone: 'warn', ms: 4000 });
    toast('Verbinde …');
    await sync.auth(a === 'up' ? 'signup' : 'in', url, key, mail, pw);
    const r = await sync.run(false);
    box.innerHTML = syncForm(sync.cfg());
    toast(r === 'pulled' ? 'Verbunden – Daten aus Konto geladen ✓' : 'Verbunden – Daten gesichert ✓', { tone: 'win' });
  } catch (e) { toast('Sync: ' + e.message, { tone: 'warn', ms: 5000 }); }
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportCsv() {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = ['Datum;Typ;Betrag;Kategorie;Konto;Notiz'].concat(S.tx.slice().sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.type === 'inc' ? 'Einnahme' : 'Ausgabe', t.amt.toFixed(2), q(catById(t.cat).name), q(accById(t.acc).name), q(t.note)].join(';')));
  download(`finanzen-umsaetze-${today()}.csv`, '﻿' + rows.join('\n'), 'text/csv');
}

/* ===================== Onboarding ===================== */
function openOnboarding() {
  const d = { salary: '', day: 25, bal: { ubs: '', neo: '', cash: '' }, fix: [['Handy-Abo', ''], ['Streaming', ''], ['ÖV-Abo', ''], ['Sonstiges', '']], gname: '', gt: '', gd: ymd(new Date(new Date().getFullYear() + 1, new Date().getMonth(), 28)) };
  let step = 0;
  const el = openSheet('', { cls: 'full' });
  el.querySelector('.scrim').onclick = null;
  const body = $('.sheet-body', el);
  const dots = () => `<div class="dots">${[0, 1, 2].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  const draw = () => {
    if (step === 0) body.innerHTML = `${dots()}<div class="ob"><div class="ob-i">👋</div><h2>Willkommen!</h2><p class="muted">In 2 Minuten bist du startklar. Alles ist optional – du kannst es später ändern.</p>
      ${field('Dein Lohn pro Monat (CHF)', `<input id="o-sal" type="number" inputmode="decimal" min="0" placeholder="z. B. 900" value="${d.salary}">`)}
      ${field('Lohn kommt am … des Monats', `<input id="o-day" type="number" inputmode="numeric" min="1" max="31" value="${d.day}">`)}
      <div class="sect">Startguthaben</div><p class="fine">Wie viel Geld hast du heute auf jedem Konto?</p>
      ${S.accounts.map(a => field(esc(a.name) + ' (CHF)', `<input data-b="${a.id}" type="number" inputmode="decimal" step="0.05" placeholder="0" value="${d.bal[a.id]}">`)).join('')}
      <div class="two">${field('Neobank heisst', `<select id="o-neo">${['Neobank', 'Revolut', 'Neon', 'Yuh'].map(n => `<option ${S.accounts[1].name === n ? 'selected' : ''}>${n}</option>`).join('')}</select>`, '')}<span></span></div>
      <button class="btn wide" data-n="1">Weiter</button></div>`;
    if (step === 1) body.innerHTML = `${dots()}<div class="ob"><div class="ob-i">🔁</div><h2>Fixe Kosten</h2><p class="muted">Monatliche Beträge, die jeden Monat automatisch eingetragen werden. Leer lassen, was du nicht hast.</p>
      ${d.fix.map((f, i) => `<div class="two"><label class="f">Name<input data-fn="${i}" maxlength="30" value="${esc(f[0])}"></label><label class="f">CHF / Monat<input data-fa="${i}" type="number" inputmode="decimal" min="0" step="0.05" value="${f[1]}"></label></div>`).join('')}
      <div class="btnrow"><button class="btn ghost" data-n="0">Zurück</button><button class="btn" data-n="2">Weiter</button></div></div>`;
    if (step === 2) body.innerHTML = `${dots()}<div class="ob"><div class="ob-i">🎯</div><h2>Erstes Sparziel</h2><p class="muted">Wofür sparst du? (z. B. Notgroschen, Ferien, Laptop)</p>
      ${field('Name', `<input id="o-gn" maxlength="40" placeholder="z. B. Notgroschen" value="${esc(d.gname)}">`)}
      <div class="two">${field('Zielbetrag (CHF)', `<input id="o-gt" type="number" inputmode="decimal" min="1" value="${d.gt}">`)}${field('Bis wann?', `<input id="o-gd" type="date" value="${d.gd}">`)}</div>
      <div class="btnrow"><button class="btn ghost" data-n="1">Zurück</button><button class="btn" data-n="fin">Los geht's 🚀</button></div></div>`;
  };
  const grab = () => {
    if (step === 0) { d.salary = $('#o-sal', el).value; d.day = $('#o-day', el).value || 25; $$('[data-b]', el).forEach(i => d.bal[i.dataset.b] = i.value); d.neo = $('#o-neo', el).value; }
    if (step === 1) $$('[data-fn]', el).forEach(i => d.fix[+i.dataset.fn][0] = i.value); $$('[data-fa]', el).forEach(i => d.fix[+i.dataset.fa][1] = i.value);
    if (step === 2) { d.gname = $('#o-gn', el).value; d.gt = $('#o-gt', el).value; d.gd = $('#o-gd', el).value; }
  };
  draw();
  el.addEventListener('click', e => {
    const b = e.target.closest('button[data-n]'); if (!b) return;
    grab();
    if (b.dataset.n !== 'fin') { step = +b.dataset.n; draw(); return; }
    const gt = parseAmt(d.gt);
    if ((d.gname.trim() && !(gt > 0)) || (!d.gname.trim() && d.gt)) return toast('Bitte Name und Zielbetrag für das Sparziel ausfüllen (oder beides leer lassen)', { tone: 'warn', ms: 4000 });
    if (d.neo) S.accounts[1].name = d.neo;
    S.accounts.forEach(a => { const v = parseAmt(d.bal[a.id]); a.start = v > 0 || v < 0 ? v : 0; });
    const sal = parseAmt(d.salary);
    if (sal > 0) S.rec.push({ id: uid(), name: 'Lehrlingslohn', amt: sal, type: 'inc', cat: 'lohn', acc: 'ubs', day: Math.min(31, Math.max(1, +d.day || 25)), last: addMonths(curYM(), -1) });
    const catFor = n => /handy|abo/i.test(n) ? 'abos' : /streaming/i.test(n) ? 'abos' : /öv|oev|ov/i.test(n) ? 'transport' : 'sonst_exp';
    d.fix.forEach(([n, a]) => { const v = parseAmt(a); if (v > 0 && n.trim()) S.rec.push({ id: uid(), name: n.trim(), amt: v, type: 'exp', cat: catFor(n), acc: 'ubs', day: 1, last: addMonths(curYM(), -1) }); });
    if (d.gname.trim() && gt > 0 && d.gd) S.goals.push({ id: uid(), name: d.gname.trim(), target: gt, date: d.gd, icon: '🎯' });
    S.onboarded = true; applyRecurring(); save(); el.close(); App.rerender();
    toast('Alles bereit! Tippe auf + für deinen ersten Eintrag.', { tone: 'win', ms: 4000 });
  });
}
