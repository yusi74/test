'use strict';
/* ===================== CSV-Import (UBS, Revolut, Neon, Yuh, andere) ===================== */
const BANKS = ['UBS', 'Revolut', 'Neon', 'Yuh', 'Andere'];

const KW = {
  essen: ['migros', 'coop', 'denner', 'aldi', 'lidl', 'volg', 'spar', 'restaurant', 'mcdonald', 'burger king', 'starbucks', 'kebab', 'pizza', 'subway', 'bäckerei', 'baeckerei', 'just eat', 'uber eats', 'sushi', 'café', 'cafe', 'kiosk', 'k kiosk', 'avec', 'takeaway', 'bakery', 'manor food', 'tibits', 'dönerei'],
  ausgang: ['bar', 'club', 'kino', 'pathé', 'cinema', 'eventfrog', 'ticketcorner', 'pub', 'disco', 'festival', 'bowling'],
  shopping: ['zalando', 'amazon', 'h&m', 'aliexpress', 'temu', 'digitec', 'galaxus', 'ikea', 'shein', 'nike', 'adidas', 'zara', 'interdiscount', 'mediamarkt', 'apple store', 'steam', 'ochsner', 'ebay', 'ricardo', 'tutti'],
  transport: ['sbb', 'zvv', 'bls', 'postauto', 'tpg', 'bvb', 'vbz', 'uber', 'bolt', 'flixbus', 'shell', 'migrol', 'avia', 'parkhaus', 'halbtax', 'tarifverbund', 'ga ', 'swiss pass', 'bernmobil', 'tankstelle', 'esso'],
  abos: ['netflix', 'spotify', 'disney', 'youtube', 'swisscom', 'sunrise', 'salt', 'yallo', 'wingo', 'digital republic', 'icloud', 'google one', 'openai', 'anthropic', 'prime video', 'apple.com', 'blue ', 'mobile', 'playstation', 'xbox', 'nintendo', 'twitch'],
  sport: ['fussball', 'fc ', 'sportverein', 'fitness', 'activ fitness', 'update fitness', 'decathlon', 'intersport', 'sportxx', 'verein', 'mitgliederbeitrag', 'skiticket', 'bergbahn'],
  gesundheit: ['apotheke', 'amavita', 'sun store', 'arzt', 'zahnarzt', 'krankenkasse', 'helsana', 'css', 'sanitas', 'swica', 'visana', 'physio', 'optiker', 'spital', 'drogerie', 'dm drogerie'],
  geschenke: ['geschenk', 'blume', 'fleurop', 'gift'],
  sparen: ['säule 3a', 'saule 3a', 'viac', 'finpension', 'frankly', 'swissquote', 'interactive brokers', 'trade republic', 'descartes', 'bitcoin', 'coinbase', 'relai', 'sparkonto', 'sparen', 'etf', 'cembra'],
  lohn: ['lohn', 'salär', 'salaer', 'gehalt', 'lehrlingslohn', 'salary', 'payroll'],
  familie: ['mama', 'papa', 'mutter', 'vater', 'eltern', 'taschengeld', 'familie', 'oma', 'opa', 'grosi', 'götti'],
};
const WHOLE = new Set(['spar', 'bar', 'pub', 'css', 'sbb', 'tpg', 'bls', 'bvb', 'vbz', 'club', 'etf', 'avia', 'esso', 'salt', 'oma', 'opa', 'mama', 'papa', 'bolt', 'coop']);
function kwMatch(desc, k) {
  const esc2 = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Kurze Stichwörter nur als ganzes Wort (sonst: 'spar' in Sparkasse, 'bar' in Bargeld)
  const whole = k.endsWith(' ') || WHOLE.has(k);
  return new RegExp('(^|[^a-zäöüéèà0-9])' + esc2.trimEnd() + (whole ? '(?![a-zäöüéèà])' : ''), 'i').test(desc);
}
function suggestCat(desc, type) {
  const learned = S.settings.learn[learnKey(desc)];
  if (learned && S.cats.some(c => c.id === learned && c.type === type)) return learned;
  const d = String(desc).toLowerCase();
  for (const [cat, list] of Object.entries(KW)) {
    const c = S.cats.find(x => x.id === cat);
    if (!c || c.type !== type) continue;
    if (list.some(k => kwMatch(d, k))) return cat;
  }
  return type === 'inc' ? 'sonst_inc' : 'sonst_exp';
}

function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const sample = text.split(/\r?\n/).slice(0, 25).join('\n');
  const delim = [';', ',', '\t'].map(d => [d, sample.split(d).length - 1]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row);
  // Kopfzeile finden (UBS hat Metadaten davor): häufigste Spaltenanzahl ≥ 3
  const counts = {}; rows.forEach(r => { if (r.length >= 3) counts[r.length] = (counts[r.length] || 0) + 1; });
  const L = +Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  if (!L) return null;
  const hi = rows.findIndex(r => r.length === L);
  return { headers: rows[hi].map(h => h.trim()), data: rows.slice(hi + 1).filter(r => r.length === L) };
}

function parseDate(s) {
  s = String(s || '').trim(); let m;
  if ((m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/))) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  if ((m = s.match(/(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\b/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${pad(+m[2])}-${pad(+m[1])}`; }
  return null;
}
function parseMoney(s) {
  s = String(s ?? '').trim().replace(/[−–]/g, '-');
  const neg = /^\(.*\)$/.test(s) || /\d\s*-$/.test(s);
  s = s.replace(/[^\d,.\-+]/g, '');
  if (!s || !/\d/.test(s)) return NaN;
  s = neg ? '-' + s.replace(/-/g, '') : s.replace(/(?!^)[-+]/g, '');
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (lc >= 0) s = /,\d{1,2}$/.test(s) && s.split(',').length === 2 ? s.replace(',', '.') : s.replace(/,/g, '');
  else if (ld >= 0 && s.split('.').length > 2) s = s.replace(/\./g, '');
  return parseFloat(s);
}

function guessMapping(h) {
  const find = (...res) => { for (const re of res) { const x = h.find(n => re.test(n)); if (x) return x; } return ''; };
  return {
    date: find(/completed|abschlussdatum|booking|buchung/i, /date|datum/i),
    amt: find(/^(amount|betrag|einzelbetrag|umsatz)$/i, /einzelbetrag/i, /^(?!.*(debit|credit|belastung|gutschrift|original)).*(amount|betrag)/i),
    debit: find(/^(belastung|debit|debit amount)$/i), credit: find(/^(gutschrift|credit|credit amount)$/i),
    desc: find(/^beschreibung1$/i, /^(description|beschreibung|merchant|text|subject|name|activity name|details)$/i, /beschreibung|description|text|merchant|name/i),
    flip: false,
  };
}

function importRows(file, map) {
  const h = file.headers, ix = n => (n ? h.indexOf(n) : -1);
  const di = ix(map.date), ai = ix(map.amt), dbi = ix(map.debit), ci = ix(map.credit), si = ix(map.desc);
  const extra = /^beschreibung1$/i.test(map.desc || '') ? h.map((n, i) => /^beschreibung[23]$/i.test(n) ? i : -1).filter(i => i >= 0) : [];
  const seen = {}, out = [];
  for (const r of file.data) {
    const date = parseDate(r[di]); if (!date) continue;
    let v = ai >= 0 ? parseMoney(r[ai]) : NaN;
    if (isNaN(v)) { const cr = ci >= 0 ? parseMoney(r[ci]) : NaN, db = dbi >= 0 ? parseMoney(r[dbi]) : NaN; if (isNaN(cr) && isNaN(db)) continue; v = (isNaN(cr) ? 0 : Math.abs(cr)) - (isNaN(db) ? 0 : Math.abs(db)); }
    if (map.flip) v = -v;
    if (!v) continue;
    const desc = [si >= 0 ? r[si] : '', ...extra.map(i => r[i])].map(x => String(x || '').trim()).filter(Boolean).join(' · ').slice(0, 90);
    const type = v > 0 ? 'inc' : 'exp', amt = Math.round(Math.abs(v) * 100) / 100;
    const base = `${date}|${amt}|${type}|${desc.toLowerCase().replace(/\s+/g, ' ')}`;
    seen[base] = (seen[base] || 0) + 1;
    const sug = suggestCat(desc, type);
    out.push({ date, amt, type, desc, hash: base + '#' + seen[base], cat: sug, sug });
  }
  return out;
}

function openImport() {
  const st = { bank: S.settings.lastBank || 'UBS', acc: S.settings.lastAcc, file: null, map: null, rows: null, name: '' };
  const el = openSheet('', { cls: 'tall' });
  const body = $('.sheet-body', el);
  const have = () => new Set(S.tx.filter(t => t.hash).map(t => t.hash));

  const drawStart = () => {
    body.innerHTML = `<h3>CSV importieren</h3><p class="muted">Exportiere im E-Banking deine Umsätze als CSV und wähle sie hier aus. Duplikate werden erkannt.</p>
      <div class="f">Bank<div class="chips">${BANKS.map(b => `<button class="chip btn-chip ${st.bank === b ? 'on' : ''}" data-bank="${b}">${b}</button>`).join('')}</div></div>
      ${field('In welches Konto?', `<select id="i-acc">${accOpts(st.acc)}</select>`)}
      <button class="btn wide" id="i-pick">📂 CSV-Datei wählen</button><input type="file" id="i-file" accept=".csv,text/csv,text/plain,.txt" hidden>
      <details class="fine"><summary>Tipps zum Export</summary><p><b>UBS:</b> E-Banking → Konto → Export → CSV. <b>Revolut:</b> Konto → Auszüge → Excel/CSV. <b>Neon / Yuh:</b> in der App unter Dokumente/Export als CSV. Die Spalten kannst du im nächsten Schritt zuordnen – die Zuordnung wird pro Bank gespeichert.</p></details>`;
  };
  const drawMap = () => {
    const h = st.file.headers, opt = (sel, none) => (none ? '<option value="">– keine –</option>' : '') + h.map(n => `<option ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('');
    const rows = st.rows, dup = have();
    const fresh = rows.filter(r => !dup.has(r.hash)).length;
    body.innerHTML = `<h3>Spalten zuordnen · ${st.bank}</h3>
      <div class="two">${field('Datum', `<select id="m-date">${opt(st.map.date, 1)}</select>`)}${field('Beschreibung', `<select id="m-desc">${opt(st.map.desc, 1)}</select>`)}</div>
      <div class="two">${field('Betrag (mit Vorzeichen)', `<select id="m-amt">${opt(st.map.amt, 1)}</select>`)}<label class="f">Vorzeichen<span class="chk"><input type="checkbox" id="m-flip" ${st.map.flip ? 'checked' : ''}> umkehren</span></label></div>
      <div class="two">${field('Belastung (optional)', `<select id="m-debit">${opt(st.map.debit, 1)}</select>`)}${field('Gutschrift (optional)', `<select id="m-credit">${opt(st.map.credit, 1)}</select>`)}</div>
      <div class="sect">Vorschau · ${rows.length} Zeilen, <b>${fresh} neu</b>${rows.length - fresh ? `, ${rows.length - fresh} Duplikate (werden übersprungen)` : ''}</div>
      ${rows.length ? `<div class="card list imp">${rows.slice(0, 60).map((r, i) => { const isDup = dup.has(r.hash); return `<div class="imp-r ${isDup ? 'dup' : ''}"><input type="checkbox" data-i="${i}" ${isDup ? 'disabled' : 'checked'} aria-label="importieren"><div class="imp-m"><b>${esc(r.desc || '(ohne Text)')}</b><small>${r.date.split('-').reverse().join('.')}${isDup ? ' · bereits vorhanden' : ''}</small></div><div class="imp-a ${r.type === 'inc' ? 'pos' : ''}">${r.type === 'inc' ? '+' : '−'}${num(r.amt)}</div><select data-c="${i}" ${isDup ? 'disabled' : ''}>${catOpts(r.type, r.cat)}</select></div>`; }).join('')}</div>${rows.length > 60 ? `<p class="fine">Es werden alle ${rows.length} Zeilen importiert; hier die ersten 60 zur Kontrolle.</p>` : ''}`
        : `<p class="muted pad">Keine gültigen Zeilen gefunden. Prüfe die Zuordnung von Datum und Betrag.</p>`}
      <div class="btnrow"><button class="btn ghost" id="i-back">Zurück</button><button class="btn" id="i-go" ${fresh ? '' : 'disabled'}>${fresh} importieren</button></div>`;
  };
  const remap = () => {
    st.map = { date: val(el, '#m-date'), desc: val(el, '#m-desc'), amt: val(el, '#m-amt'), debit: val(el, '#m-debit'), credit: val(el, '#m-credit'), flip: $('#m-flip', el).checked };
    st.rows = importRows(st.file, st.map); drawMap();
  };
  drawStart();

  el.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'i-file') {
      const f = t.files[0]; if (!f) return;
      st.acc = val(el, '#i-acc'); S.settings.lastBank = st.bank;
      let text = await f.text();
      if (text.includes('�')) try { text = new TextDecoder('windows-1252').decode(await f.arrayBuffer()); } catch (er) { /* bleibt */ }
      const file = parseCSV(text);
      if (!file || !file.data.length) return toast('Diese Datei sieht nicht wie eine CSV-Datei aus.', { tone: 'warn', ms: 4000 });
      st.file = file;
      const saved = S.settings.mapping[st.bank];
      st.map = saved && [saved.date, saved.amt, saved.desc].every(n => !n || file.headers.includes(n)) && saved.date ? { ...guessMapping(file.headers), ...saved } : guessMapping(file.headers);
      st.rows = importRows(file, st.map); drawMap();
    } else if (t.id && t.id.startsWith('m-')) remap();
    else if (t.dataset.c !== undefined) { st.rows[+t.dataset.c].cat = t.value; }
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.bank) { st.bank = b.dataset.bank; $$('[data-bank]', el).forEach(x => x.classList.toggle('on', x === b)); }
    if (b.id === 'i-pick') { st.acc = val(el, '#i-acc'); $('#i-file', el).click(); }
    if (b.id === 'i-back') drawStart();
    if (b.id === 'i-go') {
      const dup = have(), pick = new Set($$('[data-i]:checked', el).map(x => +x.dataset.i));
      // Auch Zeilen nach den ersten 60 importieren (Vorschau zeigt nur einen Teil)
      let n = 0;
      st.rows.forEach((r, i) => {
        if (dup.has(r.hash)) return;
        if (i < 60 && !pick.has(i)) return;
        if (r.cat !== r.sug && learnKey(r.desc)) S.settings.learn[learnKey(r.desc)] = r.cat;
        S.tx.push({ id: uid(), date: r.date, amt: r.amt, type: r.type, cat: r.cat, acc: st.acc, note: r.desc, hash: r.hash }); n++;
      });
      S.settings.mapping[st.bank] = { ...st.map };
      S.settings.lastAcc = st.acc;
      save(); el.close(); App.rerender();
      toast(`${n} Umsätze importiert ✓`, { tone: 'win' });
    }
  });
}
