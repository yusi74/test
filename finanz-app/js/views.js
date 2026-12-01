'use strict';
const UI = { tab: 'overview', month: curYM(), wsub: 'portfolio', filter: 'all', q: '', range: 6, calc: { pmt: 200, years: 20, rate: 5, start: 0 } };
const TITLES = { overview: 'Übersicht', tx: 'Umsätze', budget: 'Budget', goals: 'Sparziele', wealth: 'Vermögen' };

const empty = (icon, title, text, btn) => `<div class="empty"><div class="empty-i">${icon}</div><b>${title}</b><p>${text}</p>${btn || ''}</div>`;
const catDot = c => `<span class="cdot" style="--c:${esc(c.color)}">${esc(c.icon)}</span>`;

/* ===================== ÜBERSICHT ===================== */
function viewOverview() {
  const m = curYM(), s = sums(m), q = quote(s), tgt = S.settings.saveTarget;
  const total = totalBalance(), st = streak();
  const days = daysInMonth(m), dLeft = days - +today().slice(8) + 1;
  let h = '';
  h += `<section class="card hero glow"><div class="lbl">Verfügbar auf allen Konten</div>
    <div class="big">${cnt(total, 'chf')}</div>
    <div class="accs">${S.accounts.map(a => `<div><span>${esc(a.name)}</span><b>${chf(balance(a))}</b></div>`).join('')}</div></section>`;

  if (!S.tx.length) h += empty('✨', 'Los geht\'s!', 'Tippe unten rechts auf <b>+</b> und trage deine erste Ausgabe ein – dauert 3 Sekunden. Oder importiere eine CSV aus dem E-Banking.', `<button class="btn" data-act="import">CSV importieren</button>`);

  const mx = Math.max(s.inc, s.exp, 1);
  h += `<section class="card"><div class="row-h"><b>${MONTHS[+m.slice(5) - 1]}</b><span class="muted">noch ${dLeft} Tage</span></div>
    <div class="ie"><div><div class="lbl">Einnahmen</div><div class="num pos">${cnt(s.inc, 'chf0')}</div>${bar(s.inc / mx, 'var(--cyan)')}</div>
    <div><div class="lbl">Ausgaben</div><div class="num neg">${cnt(s.exp, 'chf0')}</div>${bar(s.exp / mx, 'var(--magenta)')}</div></div>
    <div class="balrow ${s.inc - s.exp >= 0 ? 'pos' : 'neg'}">Bilanz ${s.inc - s.exp >= 0 ? '+' : ''}${chf(s.inc - s.exp, 0)}</div></section>`;

  const qcol = q === null ? 'var(--muted)' : q >= tgt ? 'var(--cyan)' : q >= 0 ? 'var(--yellow)' : 'var(--magenta)';
  h += `<section class="card quote" role="button" tabindex="0" data-act="tab" data-tab="wealth" data-sub="quote">
    ${ring(q === null ? 0 : q / 100, { size: 132, thick: 13, color: qcol, inner: `<div class="q-n" style="color:${qcol}">${q === null ? '–' : cnt(Math.max(-99, q), 'pct')}</div><div class="q-l">Sparquote</div>` })}
    <div class="quote-t"><div class="lbl">Sparquote ${MONTHS[+m.slice(5) - 1]}</div>
      <p>${q === null ? 'Sobald du Einnahmen eingetragen hast, siehst du hier, wie viel du sparst.' : `Du hast <b>${chf0(Math.max(0, s.saved))}</b> gespart. Ziel: <b>${tgt} %</b>.`}</p>
      <div class="chips">${st > 0 ? `<span class="chip fire">🔥 ${st} ${st === 1 ? 'Tag' : 'Tage'} Streak</span>` : '<span class="chip">Trag heute etwas ein → Streak starten</span>'}</div></div></section>`;

  const by = spentByCat(m), items = Object.entries(by).map(([k, v]) => ({ k, v, color: esc(catById(k).color) })).sort((a, b) => b.v - a.v);
  const sp = items.reduce((a, x) => a + x.v, 0);
  h += `<section class="card"><div class="row-h"><b>Ausgaben nach Kategorie</b></div>`;
  if (!items.length) h += `<p class="muted pad">Noch keine Ausgaben in diesem Monat.</p>`;
  else h += `<div class="donut-row">${donut(items, { size: 148, thick: 20, inner: `<div class="q-n sm">${cnt(sp, 'chf0')}</div><div class="q-l">ausgegeben</div>` })}
    <div class="legend">${items.slice(0, 6).map(x => `<div><i style="background:${x.color};box-shadow:0 0 8px ${x.color}"></i><span>${esc(catById(x.k).name)}</span><b>${chf0(x.v)}</b></div>`).join('')}</div></div>`;
  h += `</section>`;

  const ms = lastMonths(UI.range);
  const labels = ms.map(x => MON[+x.slice(5) - 1]);
  const dat = ms.map(sums);
  h += `<section class="card"><div class="row-h"><b>Verlauf</b><div class="seg mini"><button class="${UI.range === 6 ? 'on' : ''}" data-act="range" data-v="6">6 Mt.</button><button class="${UI.range === 12 ? 'on' : ''}" data-act="range" data-v="12">12 Mt.</button></div></div>
    ${lineChart([{ pts: dat.map(d => d.inc), color: '#00e5ff', area: true }, { pts: dat.map(d => d.exp), color: '#ff2d95' }], labels)}
    <div class="legend inline"><span><i style="background:#00e5ff"></i>Einnahmen</span><span><i style="background:#ff2d95"></i>Ausgaben</span></div></section>`;

  const tips = makeTips().slice(0, 2);
  h += `<section class="card"><div class="row-h"><b>Spar-Tipps</b><button class="link" data-act="tab" data-tab="wealth" data-sub="tips">Alle</button></div>${tips.map(tipHtml).join('')}
    <button class="btn ghost wide" data-act="review">📊 Monatsrückblick ansehen</button></section>`;
  return h;
}
const tipHtml = t => `<div class="tip ${t.tone}"><span>${t.icon}</span><p>${esc(t.text)}</p></div>`;

/* ===================== UMSÄTZE ===================== */
function viewTx() {
  const m = UI.month, list = monthTx(m).filter(t => (UI.filter === 'all' || t.type === UI.filter) &&
    (!UI.q || (catById(t.cat).name + ' ' + (t.note || '')).toLowerCase().includes(UI.q.toLowerCase())));
  const s = sums(m);
  let h = `<div class="monthnav"><button class="iconbtn" data-act="month" data-d="-1" aria-label="Voriger Monat">‹</button><b>${monthLabel(m)}</b><button class="iconbtn" data-act="month" data-d="1" aria-label="Nächster Monat" ${m >= curYM() ? 'disabled' : ''}>›</button></div>
    <div class="ie small"><div><div class="lbl">Einnahmen</div><div class="num pos">${chf(s.inc)}</div></div><div><div class="lbl">Ausgaben</div><div class="num neg">${chf(s.exp)}</div></div></div>
    <div class="toolbar"><input id="q" type="search" placeholder="Suchen …" value="${esc(UI.q)}" aria-label="Suchen">
    <div class="seg mini"><button class="${UI.filter === 'all' ? 'on' : ''}" data-act="filter" data-v="all">Alle</button><button class="${UI.filter === 'exp' ? 'on' : ''}" data-act="filter" data-v="exp">−</button><button class="${UI.filter === 'inc' ? 'on' : ''}" data-act="filter" data-v="inc">+</button></div></div>
    <button class="btn ghost wide" data-act="import">⇪ CSV aus E-Banking importieren</button>`;
  if (!list.length) {
    h += S.tx.length ? empty('🔎', 'Nichts gefunden', UI.q || UI.filter !== 'all' ? 'Passe Suche oder Filter an.' : 'In diesem Monat gibt es noch keine Einträge.')
      : empty('🧾', 'Noch keine Umsätze', 'Tippe auf <b>+</b>, gib den Betrag ein und wähle eine Kategorie. Fertig!');
    return h;
  }
  const groups = {};
  list.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(t => (groups[t.date] = groups[t.date] || []).push(t));
  for (const d of Object.keys(groups)) {
    const day = groups[d].reduce((a, t) => a + (t.type === 'inc' ? t.amt : -t.amt), 0);
    const lab = d === today() ? 'Heute' : d === ymd(new Date(Date.now() - 864e5)) ? 'Gestern' : dateLabel(d);
    h += `<div class="dayh"><span>${lab}</span><span class="${day >= 0 ? 'pos' : 'neg'}">${day >= 0 ? '+' : ''}${chf(day)}</span></div><div class="card list">`;
    for (const t of groups[d].slice().reverse()) {
      const c = catById(t.cat);
      h += `<button class="txr" data-act="edit" data-id="${t.id}">${catDot(c)}<div class="txr-m"><b>${esc(t.note || c.name)}</b><small>${esc(c.name)} · ${esc(accById(t.acc).name)}${t.rec ? ' · 🔁' : ''}${t.goal ? ' · 🎯' : ''}</small></div><span class="txr-a ${t.type === 'inc' ? 'pos' : ''}">${t.type === 'inc' ? '+' : '−'}${num(t.amt)}</span></button>`;
    }
    h += `</div>`;
  }
  return h;
}

/* ===================== BUDGET ===================== */
function viewBudget() {
  const m = curYM(), by = spentByCat(m), dLeft = daysInMonth(m) - +today().slice(8) + 1;
  const cats = S.cats.filter(c => c.type === 'exp' && c.id !== SAVE_CAT);
  const withB = cats.filter(c => S.budgets[c.id] > 0), without = cats.filter(c => !(S.budgets[c.id] > 0));
  const totB = withB.reduce((a, c) => a + S.budgets[c.id], 0), totS = withB.reduce((a, c) => a + (by[c.id] || 0), 0);
  const left = totB - totS;
  let h = '';
  if (!withB.length) h += empty('◔', 'Noch kein Budget', 'Lege pro Kategorie ein Monatslimit fest. Dann siehst du sofort, wie viel du pro Tag noch ausgeben kannst.');
  else h += `<section class="card hero glow"><div class="lbl">Noch übrig bis Monatsende</div><div class="big ${left < 0 ? 'neg' : ''}">${cnt(left, 'chf0')}</div>
    <div class="perday ${left < 0 ? 'neg' : ''}">${left >= 0 ? `≈ <b>${chf(left / dLeft)}</b> pro Tag (${dLeft} Tage)` : 'Budget insgesamt überschritten'}</div>${bar(totB ? totS / totB : 0)}
    <div class="row-h small"><span>${chf0(totS)} ausgegeben</span><span>von ${chf0(totB)}</span></div></section>`;
  for (const c of withB) {
    const b = S.budgets[c.id], sp = by[c.id] || 0, p = sp / b, l = b - sp;
    h += `<button class="card brow" data-act="budget" data-id="${c.id}"><div class="row-h">${catDot(c)}<b class="grow">${esc(c.name)}</b><span class="${p > 1 ? 'neg' : p >= .8 ? 'warn' : ''}">${pct(p * 100)}</span></div>${bar(p)}
      <div class="row-h small"><span>${chf0(sp)} / ${chf0(b)}</span><span class="${l < 0 ? 'neg' : ''}">${l >= 0 ? `${chf(l / dLeft)} / Tag` : `${chf0(-l)} drüber`}</span></div></button>`;
  }
  if (without.length) h += `<div class="sect">Ohne Limit</div><div class="card list">${without.map(c => `<button class="txr" data-act="budget" data-id="${c.id}">${catDot(c)}<div class="txr-m"><b>${esc(c.name)}</b><small>${chf0(by[c.id] || 0)} diesen Monat</small></div><span class="link">Limit setzen</span></button>`).join('')}</div>`;

  const f = fixedSummary();
  h += `<div class="sect">Fixkosten &amp; Daueraufträge</div><section class="card"><div class="fx"><div><div class="lbl">Fixe Einnahmen</div><b class="pos">${chf0(f.inc)}</b></div><div><div class="lbl">Fixkosten / Monat</div><b class="neg">${chf0(f.cost)}</b></div></div>
    <div class="free"><span>Frei verfügbar nach Fixkosten</span><b class="${f.free < 0 ? 'neg' : 'pos'}">${chf0(f.free)}</b></div></section>`;
  if (!S.rec.length) h += empty('🔁', 'Keine wiederkehrenden Posten', 'Erfasse Lohn, Handy-Abo, Streaming oder ÖV-Abo einmal – sie werden jeden Monat automatisch eingetragen.');
  else h += `<div class="card list">${S.rec.map(r => { const c = catById(r.cat); return `<button class="txr" data-act="rec" data-id="${r.id}">${catDot(c)}<div class="txr-m"><b>${esc(r.name)}</b><small>jeden ${r.day}. · ${esc(accById(r.acc).name)}</small></div><span class="txr-a ${r.type === 'inc' ? 'pos' : ''}">${r.type === 'inc' ? '+' : '−'}${num(r.amt)}</span></button>`; }).join('')}</div>`;
  h += `<button class="btn ghost wide" data-act="rec">＋ Wiederkehrenden Posten hinzufügen</button>`;
  return h;
}

/* ===================== ZIELE ===================== */
function viewGoals() {
  let h = '';
  if (!S.goals.length) return empty('🎯', 'Dein erstes Sparziel', 'Neues Handy, Reise, Notgroschen … Lege ein Ziel mit Betrag und Wunschdatum fest – die App rechnet dir aus, was du pro Monat zurücklegen musst.', `<button class="btn" data-act="goal">Ziel erstellen</button>`);
  for (const g of S.goals) {
    const sv = goalSaved(g), p = g.target > 0 ? sv / g.target : 0, n = goalNeed(g);
    const done = sv >= g.target;
    const late = g.date.slice(0, 7) < curYM();
    h += `<section class="card goal ${done ? 'done' : ''}"><div class="goal-top" role="button" tabindex="0" data-act="goal" data-id="${g.id}">
      ${ring(p, { size: 96, thick: 10, color: done ? 'var(--green)' : 'var(--cyan)', inner: `<span class="gi">${esc(g.icon)}</span>` })}
      <div class="goal-m"><b>${esc(g.name)}</b><div class="num">${chf0(sv)} <small>/ ${chf0(g.target)}</small></div><small class="muted">${pct(p * 100)} · bis ${g.date.split('-').reverse().join('.')}</small></div></div>
      <p class="goal-need">${done ? '🎉 Ziel erreicht!' : late ? `Wunschdatum ist vorbei – noch <b>${chf0(n.left)}</b> fehlen.` : `Du musst <b>${chf0(Math.ceil(n.perMonth))} pro Monat</b> sparen, um dein Ziel bis ${new Date(g.date + 'T12:00:00').getDate()}. ${MONTHS[+g.date.slice(5, 7) - 1]} ${g.date.slice(0, 4)} zu erreichen.`}</p>
      <button class="btn ${done ? 'ghost' : ''} wide" data-act="deposit" data-id="${g.id}">＋ Einzahlen</button></section>`;
  }
  return h + `<button class="btn ghost wide" data-act="goal">＋ Neues Ziel</button>`;
}

/* ===================== VERMÖGEN ===================== */
const SUBS = [['portfolio', 'Portfolio'], ['calc', 'Rechner'], ['quote', 'Sparquote'], ['tips', 'Tipps'], ['learn', 'Lernen']];
function viewWealth() {
  let h = `<div class="subnav">${SUBS.map(([k, l]) => `<button class="${UI.wsub === k ? 'on' : ''}" data-act="wsub" data-v="${k}">${l}</button>`).join('')}</div>`;
  return h + ({ portfolio: wPortfolio, calc: wCalc, quote: wQuote, tips: wTips, learn: wLearn }[UI.wsub])();
}

function wPortfolio() {
  const tot = S.assets.reduce((a, x) => a + assetValue(x), 0), acc = totalBalance();
  let h = `<section class="card hero glow"><div class="lbl">Anlagen &amp; Sparkonten</div><div class="big">${cnt(tot, 'chf0')}</div><div class="muted">Gesamtvermögen inkl. Konten: <b>${chf0(tot + acc)}</b></div></section>`;
  if (!S.assets.length) return h + empty('💼', 'Noch nichts erfasst', 'Erfasse dein Sparkonto, Säule 3a, ETF-Depot oder Krypto und aktualisiere die Werte ab und zu – so siehst du dein Vermögen wachsen.', `<button class="btn" data-act="asset">Anlage hinzufügen</button>`);
  const dates = [...new Set(S.assets.flatMap(a => a.hist.map(x => x.d)))].sort();
  const series = dates.map(d => S.assets.reduce((s, a) => { const hh = a.hist.filter(x => x.d <= d); return s + (hh.length ? hh[hh.length - 1].v : 0); }, 0));
  h += `<section class="card"><div class="row-h"><b>Verlauf</b></div>${dates.length < 2 ? `<p class="muted pad">Aktualisiere die Werte nach einigen Wochen erneut – dann erscheint hier deine Vermögenskurve.</p>` : lineChart([{ pts: series, color: '#19f5c6', area: true }], dates.map(d => d.slice(8) + '.' + d.slice(5, 7) + '.'), { zero: false, fmt: v => v >= 1000 ? num(v / 1000, 1) + 'k' : num(v, 0) })}</section>`;
  const kinds = Object.keys(KINDS).map(k => ({ k, v: S.assets.filter(a => a.kind === k).reduce((s, a) => s + assetValue(a), 0), color: KINDS[k][1] })).filter(x => x.v > 0);
  h += `<section class="card"><div class="row-h"><b>Aufteilung</b></div><div class="donut-row">${donut(kinds, { size: 130, thick: 18 })}<div class="legend">${kinds.map(x => `<div><i style="background:${x.color}"></i><span>${KINDS[x.k][0]}</span><b>${pct(x.v / tot * 100)}</b></div>`).join('')}</div></div></section>`;
  h += `<div class="card list">${S.assets.map(a => `<button class="txr" data-act="asset" data-id="${a.id}"><span class="cdot" style="--c:${KINDS[a.kind][1]}">${{ spar: '🏦', s3a: '🛡️', etf: '📊', krypto: '₿', sonst: '💠' }[a.kind]}</span><div class="txr-m"><b>${esc(a.name)}</b><small>${KINDS[a.kind][0]} · Stand ${a.hist.length ? a.hist[a.hist.length - 1].d.split('-').reverse().join('.') : '–'}</small></div><span class="txr-a">${num(assetValue(a))}</span></button>`).join('')}</div>`;
  return h + `<button class="btn ghost wide" data-act="asset">＋ Anlage hinzufügen</button>`;
}

function wCalc() {
  const c = UI.calc;
  const yrs = Array.from({ length: c.years + 1 }, (_, i) => i);
  const inv = yrs.map(y => c.start + c.pmt * 12 * y), tot = yrs.map(y => fv(c.pmt, c.rate, y, c.start));
  const end = tot[c.years], put = inv[c.years];
  return `<section class="card"><div class="row-h"><b>Zinseszins-Rechner</b></div>
    <div class="calc-in"><label>Monatlich sparen<div class="inp"><span>CHF</span><input type="number" inputmode="decimal" min="0" max="100000" step="10" id="c-pmt" value="${c.pmt}"></div></label>
    <label>Startkapital<div class="inp"><span>CHF</span><input type="number" inputmode="decimal" min="0" max="10000000" step="100" id="c-start" value="${c.start}"></div></label></div>
    <label class="rng">Laufzeit <b id="c-yv">${c.years} Jahre</b><input type="range" id="c-years" min="10" max="40" step="1" value="${c.years}"></label>
    <label class="rng">Rendite p.a. (Annahme) <b id="c-rv">${c.rate.toString().replace('.', ',')} %</b><input type="range" id="c-rate" min="0" max="10" step="0.5" value="${c.rate}"></label>
    <div class="chips pad"><button class="chip btn-chip" data-act="rate" data-v="2">2 % Sparkonto</button><button class="chip btn-chip" data-act="rate" data-v="4">4 % vorsichtig</button><button class="chip btn-chip" data-act="rate" data-v="7">7 % ETF-Traum</button></div></section>
    <section class="card hero glow" id="c-out">${calcOut(end, put)}</section>
    <section class="card" id="c-chart">${areaChart(inv, tot, yrs.map(y => 'J' + y))}<div class="legend inline"><span><i style="background:var(--cyan)"></i>Eingezahlt</span><span><i style="background:var(--teal)"></i>Zinseszins-Wachstum</span></div></section>
    <p class="fine">Rechenbeispiel mit konstanter Rendite – keine Prognose. Echte Renditen schwanken, bei ETFs sind auch Verluste möglich. Keine Anlageberatung.</p>`;
}
const calcOut = (end, put) => `<div class="lbl">Nach der Laufzeit</div><div class="big">${chf0(end)}</div><div class="split"><div><span>Eingezahlt</span><b>${chf0(put)}</b></div><div><span>Zinseszins-Gewinn</span><b class="pos">+${chf0(end - put)}</b></div></div>`;
function updateCalc() {
  const c = UI.calc, yrs = Array.from({ length: c.years + 1 }, (_, i) => i);
  const inv = yrs.map(y => c.start + c.pmt * 12 * y), tot = yrs.map(y => fv(c.pmt, c.rate, y, c.start));
  $('#c-out').innerHTML = calcOut(tot[c.years], inv[c.years]);
  $('#c-chart').innerHTML = areaChart(inv, tot, yrs.map(y => 'J' + y)) + `<div class="legend inline"><span><i style="background:var(--cyan)"></i>Eingezahlt</span><span><i style="background:var(--teal)"></i>Zinseszins-Wachstum</span></div>`;
  $('#c-yv').textContent = c.years + ' Jahre'; $('#c-rv').textContent = String(c.rate).replace('.', ',') + ' %';
}

function wQuote() {
  const ms = lastMonths(12), qs = ms.map(m => { const q = quote(sums(m)); return q === null ? null : q; });
  const have = qs.filter(q => q !== null), cur = quote(sums(curYM())), tgt = S.settings.saveTarget;
  const sI2 = ms.reduce((a, m) => a + Math.max(0, sums(m).inc), 0), sS = ms.reduce((a, m) => { const x = sums(m); return a + (x.inc > 0 ? x.saved : 0); }, 0);
  const avg = have.length && sI2 > 0 ? sS / sI2 * 100 : null;
  let h = `<section class="card"><div class="row-h"><b>Sparquote</b><span class="muted">Ziel ${tgt} %</span></div>
    <div class="split"><div><span>Dieser Monat</span><b>${cur === null ? '–' : pct(cur)}</b></div><div><span>Ø 12 Monate</span><b>${avg === null ? '–' : pct(avg)}</b></div></div>
    ${have.length < 2 ? '<p class="muted pad">Der Verlauf erscheint, sobald du in mindestens zwei Monaten Einnahmen eingetragen hast.</p>' : lineChart([{ pts: qs.map(q => q === null ? 0 : Math.max(-50, Math.min(100, q))), color: '#00e5ff', area: true }], ms.map(m => MON[+m.slice(5) - 1]), { target: tgt, fmt: v => Math.round(v) + '%' })}
    <label class="rng">Zielwert <b id="t-v">${tgt} %</b><input type="range" id="t-rng" min="0" max="80" step="1" value="${tgt}"></label>
    <p class="fine">Sparquote = (Einnahmen − Ausgaben ohne «Sparen / Investieren») ÷ Einnahmen. Als Faustregel gelten 20 % als gutes Ziel; als Lehrling sind 10–20 % schon stark.</p></section>`;
  return h;
}
const wTips = () => `<section class="card"><div class="row-h"><b>Spar-Tipps für dich</b></div>${makeTips().map(tipHtml).join('')}</section><p class="fine">Hinweise basieren auf deinen eigenen Daten und sind keine Anlageberatung.</p>`;

const LEARN = [
  ['🛟', 'Notgroschen', 'Dein Sicherheitsnetz', ['Ein Notgroschen ist Geld für Unerwartetes: kaputtes Handy, Zahnarzt, Jobwechsel.', 'Faustregel: 3 Monatsausgaben auf einem normalen Sparkonto – jederzeit verfügbar, ohne Risiko.', 'Erst Notgroschen aufbauen, dann investieren: So musst du bei einem Börsenrückgang nichts mit Verlust verkaufen.']],
  ['🛡️', 'Säule 3a', 'Vorsorge mit Steuervorteil', ['Die 3a ist freiwilliges, gebundenes Vorsorgesparen in der Schweiz. Einzahlungen kannst du vom steuerbaren Einkommen abziehen.', 'Der Maximalbetrag für Angestellte mit Pensionskasse liegt bei rund CHF 7\'258 pro Jahr (Stand 2025/26 – bitte aktuell prüfen).', 'Das Geld ist bis kurz vor der Pensionierung gesperrt (Ausnahmen: Wohneigentum, Selbständigkeit, Auswanderung). Es gibt 3a-Konten (Zins) und 3a-Wertschriftenlösungen (Anlagefonds, mehr Chancen und Risiko).', 'Bei tiefem Einkommen ist der Steuervorteil klein – informiere dich bei deiner Bank oder einem Vergleichsportal.']],
  ['📊', 'ETFs', 'Ein Korb voller Aktien', ['Ein ETF (Exchange Traded Fund) bündelt hunderte bis tausende Firmen in einem Produkt, z. B. einen Weltindex.', 'Vorteile: günstig (tiefe jährliche Kosten), breit gestreut, einfach. Du kannst schon mit kleinen Beträgen und Sparplänen starten.', 'Wichtig: Der Wert schwankt. Investiere nur Geld, das du viele Jahre (mind. 5–10) nicht brauchst.']],
  ['🧺', 'Diversifikation', 'Nicht alles auf eine Karte', ['Streue dein Geld auf viele Firmen, Länder und Branchen. Fällt eine, wird der Rest sie auffangen.', 'Ein breiter Welt-ETF ist bereits stark diversifiziert; einzelne Aktien oder Krypto sind viel riskanter.', 'Auch Zeit streut: Regelmässig kleine Beträge investieren statt einmal alles zu einem Zeitpunkt.']],
  ['⚖️', 'Risiko & Rendite', 'Mehr Chance = mehr Schwankung', ['Sparkonto: sehr sicher, kaum Zins. Aktien/ETFs: langfristig höhere Chance, aber Kurse können 30 % und mehr fallen.', 'Langfristige Renditen sind nicht garantiert. Frühere Zahlen sagen nichts Sicheres über die Zukunft.', 'Verkaufe nicht in Panik – und investiere nie Geld, das du bald brauchst.']],
  ['❄️', 'Zinseszins', 'Zeit ist dein stärkster Hebel', ['Zinsen auf Zinsen: Dein Gewinn arbeitet im nächsten Jahr selbst mit.', 'Wer mit 19 anfängt, hat gegenüber einem Start mit 29 zehn Jahre mehr Wachstum – das ist oft mehr wert als höhere Beträge später.', 'Probiere es im Tab «Rechner» aus.']],
];
function wLearn() {
  return `<div class="learn">${LEARN.map((l, i) => `<details class="card lcard" ${i === 0 ? 'open' : ''}><summary><span class="li">${l[0]}</span><div><b>${l[1]}</b><small>${l[2]}</small></div></summary>${l[3].map(p => `<p>${p}</p>`).join('')}</details>`).join('')}</div>
    <p class="fine"><b>Hinweis:</b> Diese Lernkarten dienen nur der allgemeinen Information und sind <b>keine Anlageberatung</b> oder Empfehlung. Anlagen sind mit Risiken verbunden, ein Verlust ist möglich.</p>`;
}

const VIEWS = { overview: viewOverview, tx: viewTx, budget: viewBudget, goals: viewGoals, wealth: viewWealth };
