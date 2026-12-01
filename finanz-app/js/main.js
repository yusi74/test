'use strict';
/* ===================== App-Steuerung ===================== */
const App = {
  rerender() {
    const v = $('#view'), sc = v.scrollTop;
    $('#top-title').textContent = TITLES[UI.tab];
    $('#top-sub').textContent = UI.tab === 'overview' ? monthLabel(curYM()) : '';
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
    v.innerHTML = `<div class="page">${VIEWS[UI.tab]()}</div>`;
    v.scrollTop = sc;
    runCounters(v);
    if (UI.tab === 'tx') { const q = $('#q'); if (q) q.oninput = e => { UI.q = e.target.value; const pos = e.target.selectionStart; App.rerender(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); }; }
    if (UI.tab === 'wealth') wireWealth();
  },
  go(tab, sub) {
    if (tab !== UI.tab) { UI.tab = tab; $('#view').scrollTop = 0; }
    if (sub) UI.wsub = sub;
    App.rerender();
  },
  start() {
    this.rerender();
    if (!sync.cfg() || !sync.cfg().session) applyRecurring();
    this.rerender();
    if (!S.onboarded && !S.tx.length && !S.rec.length) openOnboarding();
    else congratulate();
  },
};

function wireWealth() {
  const num2 = (id, k, min, max) => { const e = $(id); if (!e) return; e.oninput = () => { const v = parseFloat(e.value); UI.calc[k] = isFinite(v) ? Math.max(min, Math.min(max, v)) : 0; updateCalc(); }; };
  num2('#c-pmt', 'pmt', 0, 100000); num2('#c-start', 'start', 0, 1e7); num2('#c-years', 'years', 10, 40); num2('#c-rate', 'rate', 0, 10);
  const t = $('#t-rng'); if (t) t.oninput = () => { S.settings.saveTarget = +t.value; $('#t-v').textContent = t.value + ' %'; save(); };
}

/* Glückwunsch, wenn im Vormonat alle Budgets eingehalten wurden */
function congratulate() {
  const prev = addMonths(curYM(), -1), bs = Object.keys(S.budgets);
  if (!bs.length || !monthTx(prev).length || S.settings.congrats[prev]) return;
  S.settings.congrats[prev] = 1; persistRaw();
  const by = spentByCat(prev);
  if (bs.every(k => (by[k] || 0) <= S.budgets[k])) setTimeout(() => toast(`🏆 Alle Budgets im ${MONTHS[+prev.slice(5) - 1]} eingehalten – stark!`, { tone: 'win', ms: 5000 }), 600);
}

/* Aktionen per Event-Delegation */
const ACT = {
  add: () => openAdd(null),
  settings: () => openSettings(),
  tab: el => App.go(el.dataset.tab, el.dataset.sub),
  range: el => { UI.range = +el.dataset.v; App.rerender(); },
  month: el => { const m = addMonths(UI.month, +el.dataset.d); if (m <= curYM()) { UI.month = m; App.rerender(); } },
  filter: el => { UI.filter = el.dataset.v; App.rerender(); },
  edit: el => { const t = S.tx.find(x => x.id === el.dataset.id); if (t) openAdd(t); },
  budget: el => openBudget(el.dataset.id),
  rec: el => openRec(el.dataset.id),
  goal: el => openGoal(el.dataset.id),
  deposit: el => openDeposit(el.dataset.id),
  asset: el => openAsset(el.dataset.id),
  wsub: el => { UI.wsub = el.dataset.v; App.rerender(); },
  rate: el => { UI.calc.rate = +el.dataset.v; App.rerender(); },
  review: () => openReview(),
  import: () => openImport(),
};
document.addEventListener('click', e => {
  const n = e.target.closest('[data-act]');
  if (n && ACT[n.dataset.act]) { e.preventDefault(); ACT[n.dataset.act](n); return; }
  const t = e.target.closest('#nav [data-tab]');
  if (t) App.go(t.dataset.tab);
});

/* Start */
load();
sync.set(sync.cfg() && sync.cfg().session ? 'ok' : 'off');
App.start();
sync.run().then(() => { if (applyRecurring()) App.rerender(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync.run().then(() => { applyRecurring(); App.rerender(); }); });
window.addEventListener('online', () => sync.run());
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { /* offline-Cache optional */ });

document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); } });
