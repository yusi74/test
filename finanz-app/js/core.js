'use strict';
/* ---------- Helfer ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const curYM = () => today().slice(0, 7);
const addMonths = (s, n) => { let [y, m] = s.split('-').map(Number); m += n - 1; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return `${y}-${pad(m + 1)}`; };
const daysInMonth = s => { const [y, m] = s.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const monthLabel = s => MONTHS[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4);
const dateLabel = s => { const d = new Date(s + 'T12:00:00'); return `${WD[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`; };
const monthsBetween = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };

/* Schweizer Zahlenformat: CHF 1'250.50 */
function num(n, dec = 2) {
  n = Math.abs(+n || 0);
  const [i, d] = n.toFixed(dec).split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, "'") + (d ? '.' + d : '');
}
const chf = (n, dec = 2) => (n < -0.004 ? '−' : '') + 'CHF ' + num(n, dec);
const chf0 = n => chf(n, 0);
const pct = n => Math.round(n) + ' %';

/* ---------- Standarddaten ---------- */
const DEF_CATS = [
  { id: 'essen', name: 'Essen & Trinken', icon: '🍔', color: '#ff9f43', type: 'exp' },
  { id: 'ausgang', name: 'Ausgang', icon: '🎉', color: '#ff2d95', type: 'exp' },
  { id: 'shopping', name: 'Shopping', icon: '🛍️', color: '#a55eea', type: 'exp' },
  { id: 'transport', name: 'Transport / ÖV', icon: '🚆', color: '#45aaf2', type: 'exp' },
  { id: 'abos', name: 'Handy & Abos', icon: '📱', color: '#00e5ff', type: 'exp' },
  { id: 'sport', name: 'Sport / Fussball', icon: '⚽', color: '#26de81', type: 'exp' },
  { id: 'gesundheit', name: 'Gesundheit', icon: '💊', color: '#ff6b81', type: 'exp' },
  { id: 'geschenke', name: 'Geschenke', icon: '🎁', color: '#ffd23f', type: 'exp' },
  { id: 'sparen', name: 'Sparen / Investieren', icon: '📈', color: '#19f5c6', type: 'exp' },
  { id: 'sonst_exp', name: 'Sonstiges', icon: '🧩', color: '#8395c4', type: 'exp' },
  { id: 'lohn', name: 'Lohn', icon: '💼', color: '#19f5c6', type: 'inc' },
  { id: 'familie', name: 'Familie', icon: '👪', color: '#00e5ff', type: 'inc' },
  { id: 'sonst_inc', name: 'Sonstiges', icon: '✨', color: '#8395c4', type: 'inc' },
];
const SAVE_CAT = 'sparen';
const KINDS = { spar: ['Sparkonto', '#00e5ff'], s3a: ['Säule 3a', '#19f5c6'], etf: ['ETF-Depot', '#a55eea'], krypto: ['Krypto', '#ff9f43'], sonst: ['Sonstiges', '#8395c4'] };

function defState() {
  return {
    v: 1, updated: 0, onboarded: false,
    accounts: [{ id: 'ubs', name: 'UBS', start: 0 }, { id: 'neo', name: 'Neobank', start: 0 }, { id: 'cash', name: 'Bargeld', start: 0 }],
    cats: JSON.parse(JSON.stringify(DEF_CATS)),
    tx: [], rec: [], budgets: {}, goals: [], assets: [], entryDays: [],
    settings: { saveTarget: 20, mapping: {}, learn: {}, lastAcc: 'ubs', lastType: 'exp', congrats: {}, lastBank: 'UBS' },
  };
}

/* ---------- Speicher ---------- */
const KEY = 'finanz.v1';
let S = defState();
const HEX = /^#[0-9a-f]{3,8}$/i, IDRE = /^[\w-]{1,40}$/, DATE = /^\d{4}-\d{2}-\d{2}$/, YM = /^\d{4}-\d{2}$/;
/** Macht beliebige (importierte/Cloud-)Daten sicher und vollständig. */
function normalize(o) {
  o = o && typeof o === 'object' ? o : {};
  const d = defState(), s = Object.assign(d, o);
  s.settings = Object.assign(defState().settings, o.settings && typeof o.settings === 'object' ? o.settings : {});
  const arr = x => (Array.isArray(x) ? x.filter(i => i && typeof i === 'object') : []);
  const str = (x, n = 60) => String(x ?? '').slice(0, n);
  const num0 = x => (isFinite(+x) ? +x : 0);
  s.updated = num0(o.updated);
  s.accounts = arr(o.accounts).filter(a => IDRE.test(a.id)).map(a => ({ id: a.id, name: str(a.name, 20) || 'Konto', start: num0(a.start) }));
  if (!s.accounts.length) s.accounts = defState().accounts;
  s.cats = arr(o.cats).filter(c => IDRE.test(c.id) && (c.type === 'exp' || c.type === 'inc'))
    .map(c => ({ id: c.id, name: str(c.name, 30) || 'Kategorie', icon: str(c.icon, 8) || '🏷️', color: HEX.test(c.color) ? c.color : '#8395c4', type: c.type }));
  if (!s.cats.length) s.cats = JSON.parse(JSON.stringify(DEF_CATS));
  s.tx = arr(o.tx).filter(t => IDRE.test(t.id) && DATE.test(t.date) && +t.amt > 0 && isFinite(+t.amt) && (t.type === 'exp' || t.type === 'inc'))
    .map(t => { const r = { id: t.id, date: t.date, amt: +t.amt, type: t.type, cat: str(t.cat, 40), acc: str(t.acc, 40), note: str(t.note, 90) }; if (t.goal) r.goal = str(t.goal, 40); if (t.rec) r.rec = str(t.rec, 40); if (t.hash) r.hash = str(t.hash, 200); return r; });
  s.rec = arr(o.rec).filter(r => IDRE.test(r.id) && +r.amt > 0 && (r.type === 'exp' || r.type === 'inc'))
    .map(r => ({ id: r.id, name: str(r.name, 40), amt: +r.amt, type: r.type, cat: str(r.cat, 40), acc: str(r.acc, 40), day: Math.min(31, Math.max(1, Math.round(num0(r.day)) || 1)), last: YM.test(r.last) ? r.last : addMonths(curYM(), -1) }));
  s.goals = arr(o.goals).filter(g => IDRE.test(g.id) && +g.target > 0 && DATE.test(g.date)).map(g => ({ id: g.id, name: str(g.name, 40), target: +g.target, date: g.date, icon: str(g.icon, 8) || '🎯' }));
  s.assets = arr(o.assets).filter(a => IDRE.test(a.id)).map(a => ({ id: a.id, name: str(a.name, 40), kind: KINDS[a.kind] ? a.kind : 'sonst', hist: arr(a.hist).filter(h => DATE.test(h.d) && isFinite(+h.v)).map(h => ({ d: h.d, v: +h.v })).sort((x, y) => x.d.localeCompare(y.d)) }));
  s.budgets = {}; if (o.budgets && typeof o.budgets === 'object') for (const k in o.budgets) if (+o.budgets[k] > 0 && isFinite(+o.budgets[k])) s.budgets[k] = +o.budgets[k];
  s.entryDays = Array.isArray(o.entryDays) ? o.entryDays.filter(x => typeof x === 'string' && DATE.test(x)) : [];
  s.settings.mapping = s.settings.mapping && typeof s.settings.mapping === 'object' ? s.settings.mapping : {};
  s.settings.learn = s.settings.learn && typeof s.settings.learn === 'object' ? s.settings.learn : {};
  s.settings.congrats = s.settings.congrats && typeof s.settings.congrats === 'object' ? s.settings.congrats : {};
  s.settings.saveTarget = Math.min(100, Math.max(0, num0(s.settings.saveTarget)));
  s.onboarded = !!o.onboarded;
  return s;
}
function load() {
  let r = null;
  try { r = localStorage.getItem(KEY); S = normalize(r ? JSON.parse(r) : null); }
  catch (e) { try { if (r) localStorage.setItem(KEY + '.corrupt', r); } catch (e2) { /* egal */ } S = defState(); }
}
let warnedStore = false;
function persistRaw() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch (e) { if (!warnedStore && window.toast) { warnedStore = true; toast('Speichern auf diesem Gerät fehlgeschlagen – bitte Backup exportieren (⚙︎)', { tone: 'warn', ms: 6000 }); } return false; }
}
function save() { S.updated = Date.now(); persistRaw(); sync.schedule(); }
/* Änderungen aus einem anderen Tab übernehmen */
window.addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  try { const n = normalize(JSON.parse(e.newValue)); if (n.updated >= S.updated) { S = n; if (window.App) App.rerender(); } } catch (er) { /* ignorieren */ }
});

/* ---------- Berechnungen ---------- */
const catById = id => S.cats.find(c => c.id === id) || { id, name: 'Gelöscht', icon: '❔', color: '#8395c4', type: 'exp' };
const accById = id => S.accounts.find(a => a.id === id) || S.accounts[0];
const monthTx = m => S.tx.filter(t => t.date.startsWith(m));
function sums(m) {
  let inc = 0, exp = 0, spent = 0;
  for (const t of monthTx(m)) {
    if (t.type === 'inc') inc += t.amt;
    else { exp += t.amt; if (t.cat !== SAVE_CAT) spent += t.amt; }
  }
  return { inc, exp, spent, saved: inc - spent };
}
const quote = s => (s.inc > 0 ? s.saved / s.inc * 100 : null);
function balance(acc) {
  const t0 = today();
  let b = +acc.start || 0;
  for (const t of S.tx) if (t.acc === acc.id && t.date <= t0) b += t.type === 'inc' ? t.amt : -t.amt;
  return b;
}
const totalBalance = () => S.accounts.reduce((a, x) => a + balance(x), 0);
function spentByCat(m) {
  const r = {};
  for (const t of monthTx(m)) if (t.type === 'exp' && t.cat !== SAVE_CAT) r[t.cat] = (r[t.cat] || 0) + t.amt;
  return r;
}
function lastMonths(n) { const c = curYM(); return Array.from({ length: n }, (_, i) => addMonths(c, i - n + 1)); }
function recentCats(type) {
  const seen = []; // zuletzt benutzte zuerst
  for (let i = S.tx.length - 1; i >= 0 && seen.length < 40; i--) {
    const t = S.tx[i];
    if (t.type === type && !seen.includes(t.cat)) seen.push(t.cat);
  }
  const all = S.cats.filter(c => c.type === type);
  const first = seen.map(id => all.find(c => c.id === id)).filter(Boolean);
  return [...first, ...all.filter(c => !first.includes(c))];
}
function markEntry() {
  const t = today();
  if (!S.entryDays.includes(t)) { S.entryDays.push(t); S.entryDays.sort(); }
}
function streak() {
  const set = new Set(S.entryDays);
  let d = new Date();
  if (!set.has(ymd(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function fv(pmt, rate, years, start = 0) {
  const r = rate / 100 / 12, n = years * 12;
  if (r === 0) return start + pmt * n;
  const g = Math.pow(1 + r, n);
  return start * g + pmt * (g - 1) / r;
}
function goalSaved(g) { return S.tx.filter(t => t.goal === g.id && t.type === 'exp' && t.cat === SAVE_CAT).reduce((a, t) => a + t.amt, 0); }
function goalNeed(g) {
  const left = Math.max(0, g.target - goalSaved(g));
  const months = Math.max(1, monthsBetween(curYM(), g.date.slice(0, 7)));
  return { left, months, perMonth: left / months };
}
function assetValue(a) { return a.hist.length ? a.hist[a.hist.length - 1].v : 0; }
function parseAmt(s) {
  const n = parseFloat(String(s).replace(',', '.'));
  return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

/* Wiederkehrende Posten automatisch eintragen */
function applyRecurring() {
  const cm = curYM(), td = +today().slice(8);
  let changed = false;
  for (const r of S.rec) {
    let m = addMonths(r.last, 1);
    while (m <= cm) {
      const day = Math.min(r.day, daysInMonth(m));
      if (m === cm && day > td) break;
      S.tx.push({ id: uid(), date: `${m}-${pad(day)}`, amt: r.amt, type: r.type, cat: r.cat, acc: r.acc, note: r.name, rec: r.id });
      r.last = m; changed = true; m = addMonths(m, 1);
    }
  }
  if (changed) persistRaw();
  return changed;
}
function fixedSummary() {
  const inc = S.rec.filter(r => r.type === 'inc').reduce((a, r) => a + r.amt, 0);
  const cost = S.rec.filter(r => r.type === 'exp').reduce((a, r) => a + r.amt, 0);
  return { inc, cost, free: inc - cost };
}

/* ---------- Spar-Tipps ---------- */
function makeTips() {
  const tips = [], cm = curYM(), s = sums(cm);
  if (!S.tx.length) return [{ icon: '👋', tone: 'info', text: 'Trage ein paar Ausgaben ein – dann bekommst du hier persönliche Spar-Tipps.' }];
  const prev = [1, 2, 3].map(i => addMonths(cm, -i)).filter(m => monthTx(m).length);
  const cur = spentByCat(cm);
  const avg = {};
  prev.forEach(m => { const b = spentByCat(m); for (const k in b) avg[k] = (avg[k] || 0) + b[k] / prev.length; });
  if (prev.length) {
    Object.keys(cur).map(k => ({ k, v: cur[k], a: avg[k] || 0 })).filter(x => x.a > 0 && x.v > x.a * 1.3 && x.v - x.a >= 15)
      .sort((a, b) => (b.v - b.a) - (a.v - a.a)).slice(0, 2).forEach(x => {
        tips.push({ icon: '⚠️', tone: 'warn', text: `Du hast diesen Monat ${Math.round((x.v / x.a - 1) * 100)} % mehr für ${catById(x.k).name} ausgegeben als im Schnitt (${chf0(x.v)} statt Ø ${chf0(x.a)}).` });
      });
    const flex = ['ausgang', 'shopping', 'essen', 'sonst_exp', 'abos'].map(k => ({ k, a: avg[k] || 0 })).sort((a, b) => b.a - a.a)[0];
    if (flex && flex.a >= 25) {
      const x = Math.max(5, Math.round(flex.a * 0.2 / 5) * 5);
      tips.push({ icon: '💡', tone: 'good', text: `Wenn du jeden Monat ${chf0(x)} weniger für ${catById(flex.k).name} ausgibst und investierst, sind das in 20 Jahren ca. ${chf0(Math.round(fv(x, 5, 20) / 10) * 10)} (bei angenommenen 5 % Rendite – keine Garantie).` });
    }
  }
  const q = quote(s);
  if (q !== null) {
    if (q >= S.settings.saveTarget) tips.push({ icon: '🚀', tone: 'good', text: `Sparquote ${pct(q)} – du liegst über deinem Ziel von ${S.settings.saveTarget} %. Stark!` });
    else tips.push({ icon: '🎯', tone: 'info', text: `Sparquote ${pct(q)} – dein Ziel sind ${S.settings.saveTarget} %. Dir fehlen noch ${chf0(Math.max(0, s.inc * S.settings.saveTarget / 100 - s.saved))} diesen Monat.` });
  }
  const monthlySpend = prev.length ? prev.reduce((a, m) => a + sums(m).spent, 0) / prev.length : s.spent;
  if (monthlySpend > 0) {
    const goal = monthlySpend * 3, have = totalBalance();
    if (have < goal) tips.push({ icon: '🛟', tone: 'info', text: `Notgroschen: Ziel sind ca. 3 Monatsausgaben (${chf0(goal)}). Du hast ${chf0(Math.max(0, have))} auf deinen Konten.` });
  }
  if (!Object.keys(S.budgets).length) tips.push({ icon: '◔', tone: 'info', text: 'Setze im Tab «Budget» Limits pro Kategorie – so siehst du sofort, wie viel pro Tag übrig bleibt.' });
  const st = streak();
  if (st >= 3) tips.push({ icon: '🔥', tone: 'good', text: `${st} Tage in Folge eingetragen – dranbleiben!` });
  return tips;
}

/* ---------- Cloud-Sync (optional, Supabase) ---------- */
const sync = {
  status: 'off',
  cfg() { try { return JSON.parse(localStorage.getItem('finanz.sync') || 'null'); } catch (e) { return null; } },
  setCfg(c) { if (c) localStorage.setItem('finanz.sync', JSON.stringify(c)); else localStorage.removeItem('finanz.sync'); this.set(c && c.session ? 'ok' : 'off'); },
  set(s) {
    this.status = s;
    const d = document.getElementById('syncdot');
    if (d) { d.className = 'syncdot ' + s; d.title = { off: 'Sync aus (nur auf diesem Gerät)', ok: 'Synchronisiert', pending: 'Änderungen warten …', sync: 'Synchronisiere …', err: 'Sync-Fehler – wird erneut versucht' }[s] || ''; }
  },
  async auth(mode, url, key, email, pw) {
    url = url.trim().replace(/\/+$/, '');
    const path = mode === 'signup' ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
    const r = await fetch(url + path, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.msg || j.error_description || j.message || ('Fehler ' + r.status));
    if (!j.access_token) throw new Error('Bitte bestätige zuerst deine E-Mail (Link im Postfach), dann melde dich an.');
    const cfg = { url, key, email, session: { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user.id } };
    this.setCfg(cfg);
    return cfg;
  },
  async token() {
    const c = this.cfg();
    if (!c || !c.session) throw new Error('nologin');
    if (c.session.expires_at - Date.now() < 60000) {
      const r = await fetch(c.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: c.session.refresh_token }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.access_token) { c.session = null; localStorage.setItem('finanz.sync', JSON.stringify(c)); this.set('off'); if (window.toast) toast('Sync-Sitzung abgelaufen – bitte in den Einstellungen neu anmelden', { tone: 'warn', ms: 6000 }); throw new Error('Sitzung abgelaufen – bitte neu anmelden'); }
      c.session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000, uid: j.user.id };
      localStorage.setItem('finanz.sync', JSON.stringify(c));
    }
    return c;
  },
  async pull() {
    const c = await this.token();
    const r = await fetch(`${c.url}/rest/v1/snapshots?select=data,updated_at&user_id=eq.${c.session.uid}`, { headers: { apikey: c.key, Authorization: 'Bearer ' + c.session.access_token } });
    if (!r.ok) throw new Error('Laden fehlgeschlagen (' + r.status + ') – ist die Tabelle «snapshots» angelegt?');
    return (await r.json())[0] || null;
  },
  async push() {
    const c = await this.token();
    const r = await fetch(`${c.url}/rest/v1/snapshots?on_conflict=user_id`, {
      method: 'POST',
      headers: { apikey: c.key, Authorization: 'Bearer ' + c.session.access_token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: c.session.uid, data: S, updated_at: new Date(S.updated || Date.now()).toISOString() }),
    });
    if (!r.ok) throw new Error('Speichern fehlgeschlagen (' + r.status + ')');
  },
  schedule() {
    const c = this.cfg();
    if (!c || !c.session) return;
    this.set('pending');
    clearTimeout(this._t);
    this._t = setTimeout(() => this.run(), 1500);
  },
  /** Gleicht ab: neuere Version gewinnt (ganzer Datenstand). */
  async run(silent = true) {
    const c = this.cfg();
    if (!c || !c.session) return 'off';
    if (!navigator.onLine) { this.set('err'); return 'offline'; }
    if (this._busy) { this._again = true; return 'busy'; }
    this._busy = true;
    try {
      this.set('sync');
      const rem = await this.pull();
      const remTs = rem ? new Date(rem.updated_at).getTime() : 0;
      let res = 'ok';
      if (rem && remTs > (S.updated || 0) + 1000) {
        S = normalize(rem.data); S.updated = remTs; persistRaw();
        if (window.App) App.rerender();
        res = 'pulled';
        if (window.toast) toast('Neueste Daten aus deinem Konto geladen');
      } else if (!rem || (S.updated || 0) > remTs + 1000) { await this.push(); res = 'pushed'; }
      this.set('ok');
      return res;
    } catch (e) {
      this.set(this.cfg() && this.cfg().session ? 'err' : 'off');
      if (!silent) throw e;
      return 'err';
    } finally {
      this._busy = false;
      if (this._again) { this._again = false; this.schedule(); }
    }
  },
};
