'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* Bilder mit Fallback-Verlauf */
$$('.ph[data-img]').forEach(el => {
  const src = (window.RUTZ_IMG || {})[el.dataset.img]; if (!src) return;
  const im = new Image(); im.alt = el.dataset.alt || ''; im.loading = el.dataset.eager ? 'eager' : 'lazy'; im.decoding = 'async';
  im.style.opacity = 0;
  im.onload = () => { el.classList.add('has'); im.style.opacity = 1; };
  im.onerror = () => { im.style.display = 'none'; };
  im.src = src; el.appendChild(im);
});

/* Navigation */
const nav = $('.nav'), burger = $('.burger'), menu = $('.menu');
const onScroll = () => nav.classList.toggle('solid', scrollY > 30);
onScroll(); addEventListener('scroll', onScroll, { passive: true });
const closeMenu = () => { menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
burger.addEventListener('click', () => { const o = menu.classList.toggle('open'); burger.setAttribute('aria-expanded', String(o)); document.body.style.overflow = o ? 'hidden' : ''; });
$$('.menu a').forEach(a => a.addEventListener('click', closeMenu));
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

/* Einblenden beim Scrollen */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
$$('.rv,.mask').forEach(el => io.observe(el));

/* Parallax im Hero */
const hb = $('.hero-bg');
if (hb && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  addEventListener('scroll', () => { if (scrollY < innerHeight * 1.2) hb.style.transform = `translate3d(0,${scrollY * .22}px,0) scale(1.06)`; }, { passive: true });
}

/* Öffnungszeiten live (Zeitzone Zürich). 0=So … 6=Sa → [von, bis] in Minuten */
const HOURS = { 2: [660, 1080], 3: [660, 1080], 4: [660, 1080], 5: [660, 1200], 6: [660, 960] };
const DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
function zurich() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { d: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m: +p.hour * 60 + +p.minute };
}
function openState() {
  const { d, m } = zurich(), h = HOURS[d], fmt = x => `${Math.floor(x / 60)}.${String(x % 60).padStart(2, '0')}`;
  if (h && m >= h[0] && m < h[1]) return { open: true, text: `Jetzt geöffnet · bis ${fmt(h[1])} Uhr${d === 5 && m >= 1080 ? ' · Apérutz' : ''}` };
  if (h && m < h[0]) return { open: false, text: `Geschlossen · öffnet heute ${fmt(h[0])} Uhr` };
  for (let i = 1; i <= 7; i++) { const n = (d + i) % 7; if (HOURS[n]) return { open: false, text: `Geschlossen · öffnet ${i === 1 ? 'morgen' : DAYS[n]} ${fmt(HOURS[n][0])} Uhr` }; }
}
$$('[data-open]').forEach(b => { const s = openState(); b.classList.toggle('open', s.open); $('.t', b).textContent = s.text; });
const today = zurich().d;
$$('[data-day]').forEach(li => { if (li.dataset.day.split(',').includes(String(today))) li.classList.add('today'); });

/* Formulare: Validierung; ohne Server wird das E-Mail-Programm mit vorbereiteter Nachricht geöffnet */
const MAIL_TO = 'clan@therutz.ch';
function setErr(f, msg) {
  f.classList.toggle('err', !!msg);
  let m = $('.msg', f); if (!m) { m = document.createElement('div'); m.className = 'msg'; f.appendChild(m); }
  m.textContent = msg || '';
}
function validate(form) {
  let ok = true;
  $$('[required]', form).forEach(inp => {
    const f = inp.closest('.field') || inp.closest('.check'); let msg = '';
    if (inp.type === 'checkbox' ? !inp.checked : !inp.value.trim()) msg = inp.type === 'checkbox' ? 'Bitte bestätigen.' : 'Bitte ausfüllen.';
    else if (inp.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(inp.value.trim())) msg = 'Bitte eine gültige E-Mail-Adresse eingeben.';
    else if (inp.type === 'date' && inp.value && inp.value < new Date().toISOString().slice(0, 10)) msg = 'Das Datum liegt in der Vergangenheit.';
    if (f) setErr(f, msg);
    if (msg) ok = false;
  });
  return ok;
}
$$('form[data-mail]').forEach(form => {
  const dt = $('input[type=date]', form); if (dt) dt.min = new Date().toISOString().slice(0, 10);
  const q = new URLSearchParams(location.search).get('thema'), sel = $('select[name=thema]', form);
  if (q && sel) [...sel.options].forEach(o => { if (o.value.toLowerCase() === q.toLowerCase()) sel.value = o.value; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const hp = $('.hp input', form); if (hp && hp.value) return;
    if (!validate(form)) { const bad = $('.err', form); if (bad) bad.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const d = Object.fromEntries(new FormData(form)), news = form.dataset.mail === 'news';
    const subject = news ? 'Anmeldung The Rutz Clan' : `Anfrage: ${d.thema || 'Allgemein'}`;
    const body = news ? `Bitte nehmt mich in den Rutz Clan auf.\nE-Mail: ${d.email}`
      : `Name: ${d.name}\nE-Mail: ${d.email}\nTelefon: ${d.tel || '–'}\nThema: ${d.thema}\nWunschtermin: ${d.datum || '–'}\n\n${d.nachricht || ''}`;
    location.href = `mailto:${MAIL_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const ok = $('.ok', form.parentElement); if (ok) ok.classList.add('show');
    form.reset();
  });
});
$$('[data-year]').forEach(e => { e.textContent = new Date().getFullYear(); });
