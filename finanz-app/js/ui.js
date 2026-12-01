'use strict';
/* ---------- Toasts ---------- */
function toast(msg, opt = {}) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + (opt.tone || '');
  el.innerHTML = `<span>${esc(msg)}</span>` + (opt.action ? `<button>${esc(opt.action)}</button>` : '');
  box.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  let gone = false;
  const rm = () => { if (gone) return; gone = true; el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
  if (opt.action) el.querySelector('button').onclick = () => { opt.onAction && opt.onAction(); rm(); };
  setTimeout(rm, opt.ms || (opt.action ? 6000 : 2800));
  if (opt.tone === 'win' && navigator.vibrate) try { navigator.vibrate(30); } catch (e) { /* egal */ }
}

/* ---------- Bottom-Sheets ---------- */
function openSheet(html, opt = {}) {
  const el = document.createElement('div');
  el.className = 'sheet-wrap';
  el.innerHTML = `<div class="scrim"></div><div class="sheet ${opt.cls || ''}" role="dialog" aria-modal="true"><div class="grab"></div><div class="sheet-body">${html}</div></div>`;
  $('#sheets').appendChild(el);
  requestAnimationFrame(() => el.classList.add('open'));
  el.close = () => { el.classList.remove('open'); el.closed = true; setTimeout(() => { el.remove(); opt.onClose && opt.onClose(); }, 240); };
  $('.scrim', el).onclick = el.close;
  // Wischen nach unten zum Schliessen (am Griff)
  const grab = $('.grab', el), sh = $('.sheet', el);
  let y0 = null;
  grab.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  grab.addEventListener('touchmove', e => { if (y0 !== null) sh.style.transform = `translateY(${Math.max(0, e.touches[0].clientY - y0)}px)`; }, { passive: true });
  grab.addEventListener('touchend', e => {
    if (y0 === null) return;
    const dy = e.changedTouches[0].clientY - y0; y0 = null;
    if (dy > 90) el.close(); else sh.style.transform = '';
  });
  return el;
}
const topSheet = () => { const s = $$('#sheets .sheet-wrap').filter(x => !x.closed); return s[s.length - 1]; };

/* ---------- Zahlen hochzählen ---------- */
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function fmtKind(v, kind) {
  if (kind === 'pct') return Math.round(v) + (document.documentElement.dataset.nopct ? '' : ' %');
  if (kind === 'int') return String(Math.round(v));
  if (kind === 'chf0') return chf(v, 0);
  return chf(v, 2);
}
function cnt(v, kind = 'chf') { return `<span data-count="${v}" data-kind="${kind}">${fmtKind(v, kind)}</span>`; }
function runCounters(root) {
  $$('[data-count]', root).forEach(el => {
    const to = +el.dataset.count, kind = el.dataset.kind;
    if (REDUCED || !isFinite(to)) return;
    const t0 = performance.now(), dur = 750;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtKind(to * e, kind);
      if (p < 1) requestAnimationFrame(step); else el.textContent = fmtKind(to, kind);
    };
    requestAnimationFrame(step);
  });
}

/* ---------- Diagramme (SVG) ---------- */
function ring(p, { size = 120, thick = 12, color = 'var(--cyan)', inner = '' } = {}) {
  p = Math.max(0, Math.min(1, p || 0));
  const r = (size - thick) / 2, c = 2 * Math.PI * r;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="${thick}"/>
    <circle class="ring-p" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${thick}" stroke-linecap="round"
      stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" style="--c:${c.toFixed(1)};filter:drop-shadow(0 0 6px ${color})" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <div class="ring-in">${inner}</div></div>`;
}

function donut(items, { size = 150, thick = 20, inner = '' } = {}) {
  const total = items.reduce((a, x) => a + x.v, 0);
  const r = (size - thick) / 2, C = 2 * Math.PI * r, gap = items.length > 1 ? 2 : 0;
  let off = 0, segs = '';
  if (total > 0) for (const x of items) {
    const len = x.v / total * C;
    segs += `<circle class="seg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${x.color}" stroke-width="${thick}"
      stroke-dasharray="${Math.max(0, len - gap).toFixed(1)} ${(C - Math.max(0, len - gap)).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" style="--c:${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
    off += len;
  } else segs = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="${thick}"/>`;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}">${segs}</svg><div class="ring-in">${inner}</div></div>`;
}

/** Liniendiagramm. series: [{pts:[...], color, dash?, area?}] labels: [..] */
function lineChart(series, labels, { h = 170, target = null, fmt = v => num(v, 0), zero = true } = {}) {
  const W = 340, pl = 38, pr = 10, pt = 12, pb = 24, iw = W - pl - pr, ih = h - pt - pb;
  let all = series.flatMap(s => s.pts).concat(target !== null ? [target] : []);
  let max = Math.max(...all, 1), min = zero ? Math.min(0, ...all) : Math.min(...all);
  if (max === min) max = min + 1;
  const n = labels.length, X = i => pl + (n === 1 ? iw / 2 : i / (n - 1) * iw), Y = v => pt + ih - (v - min) / (max - min) * ih;
  let g = '';
  for (let i = 0; i <= 3; i++) {
    const v = min + (max - min) * i / 3, y = Y(v);
    g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,.06)"/><text x="${pl - 6}" y="${y + 3}" text-anchor="end" class="ax">${fmt(v)}</text>`;
  }
  const every = Math.ceil(n / 7);
  labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) g += `<text x="${X(i)}" y="${h - 6}" text-anchor="middle" class="ax">${esc(l)}</text>`; });
  let body = '';
  if (target !== null) body += `<line x1="${pl}" x2="${W - pr}" y1="${Y(target)}" y2="${Y(target)}" stroke="var(--yellow)" stroke-dasharray="4 4" stroke-width="1.2" opacity=".8"/>`;
  series.forEach((s, k) => {
    const d = s.pts.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
    if (s.area) body += `<defs><linearGradient id="ga${k}${s.color.replace(/\W/g, '')}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".35"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${X(n - 1)} ${Y(min)} L${X(0)} ${Y(min)} Z" fill="url(#ga${k}${s.color.replace(/\W/g, '')})" class="fade"/>`;
    body += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" pathLength="1" class="draw" style="filter:drop-shadow(0 0 4px ${s.color})" ${s.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
    if (n <= 14) s.pts.forEach((v, i) => { body += `<circle cx="${X(i)}" cy="${Y(v)}" r="2.6" fill="${s.color}" class="fade"/>`; });
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img">${g}${body}</svg>`;
}

/** Gestapelte Fläche: unten "eingezahlt", oben "Wachstum" (Gesamt). */
function areaChart(inv, tot, labels, { h = 190 } = {}) {
  const W = 340, pl = 44, pr = 10, pt = 12, pb = 24, iw = W - pl - pr, ih = h - pt - pb;
  const max = Math.max(...tot, 1), n = tot.length;
  const X = i => pl + i / (n - 1) * iw, Y = v => pt + ih - v / max * ih;
  const path = a => a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  let g = '';
  for (let i = 0; i <= 3; i++) {
    const v = max * i / 3, y = Y(v);
    g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,.06)"/><text x="${pl - 6}" y="${y + 3}" text-anchor="end" class="ax">${v >= 1000 ? num(v / 1000, v >= 10000 ? 0 : 1) + 'k' : num(v, 0)}</text>`;
  }
  const every = Math.ceil(n / 6);
  labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) g += `<text x="${X(i)}" y="${h - 6}" text-anchor="middle" class="ax">${esc(l)}</text>`; });
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img">${g}
    <path d="${path(tot)} L${X(n - 1)} ${Y(0)} L${X(0)} ${Y(0)} Z" fill="var(--teal)" opacity=".28" class="fade"/>
    <path d="${path(tot)}" fill="none" stroke="var(--teal)" stroke-width="2.4" pathLength="1" class="draw" style="filter:drop-shadow(0 0 4px var(--teal))"/>
    <path d="${path(inv)} L${X(n - 1)} ${Y(0)} L${X(0)} ${Y(0)} Z" fill="var(--cyan)" opacity=".35" class="fade"/>
    <path d="${path(inv)}" fill="none" stroke="var(--cyan)" stroke-width="2" pathLength="1" class="draw"/></svg>`;
}

/** Fortschrittsbalken. p in 0..∞ */
function bar(p, color) {
  const c = color || (p > 1 ? 'var(--red)' : p >= 0.8 ? 'var(--yellow)' : 'var(--green)');
  return `<div class="bar"><i style="width:${Math.min(100, p * 100).toFixed(1)}%;background:${c};box-shadow:0 0 10px ${c}"></i></div>`;
}
