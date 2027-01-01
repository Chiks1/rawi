/* Lecture du texte : continue, avec places enregistrées, reprise automatique et écoute facultative */
(() => {
const R = window.RAWI; if (!R) return; const $ = id => document.getElementById(id), { ls, au } = R;
const el = (t, c, x, a = {}) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; for (const k in a) e.setAttribute(k, a[k]); return e; };
const svg = (d, fill) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', 22); s.setAttribute('height', 22); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('fill', fill ? 'currentColor' : 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', 2); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'round'); s.append(p); return s; };
document.head.append(el('style', '', `
#read{background:var(--foam);color:#13282b}#readAt{margin-top:-6px}
#rd{position:fixed;inset:0;z-index:20;display:grid;grid-template-rows:auto minmax(0,1fr) auto;background:var(--rb);color:var(--rt);--rb:#071d22;--rt:#ece4d3;--rh:#ffb49c;--rs:rgba(255,154,122,.2)}
#rd[data-theme=paper]{--rb:#f4ead5;--rt:#35291a;--rh:#9a3d1f;--rs:rgba(206,92,54,.18)}#rd[data-theme=white]{--rb:#fff;--rt:#1b1f20;--rh:#a33c1b;--rs:rgba(206,92,54,.16)}
#rd .rb{background:#0a2329;color:var(--foam);display:flex;align-items:center;gap:8px;padding:8px max(12px,env(safe-area-inset-right,0px)) 8px max(12px,env(safe-area-inset-left,0px))}
#rd .top{padding-top:calc(8px + env(safe-area-inset-top,0px))}#rd .bot{padding-bottom:calc(8px + env(safe-area-inset-bottom,0px))}
#rd .rb button{background:none;padding:8px 10px;min-height:44px;min-width:44px;font-size:15px;border-radius:12px}#rd .rb button.on{color:var(--hot)}
#rdT{flex:1;text-align:center;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#rdP{flex:1;text-align:center;font-size:13px;color:var(--dim);line-height:1.45}
#rdS{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;outline:none}
#rdB{max-width:700px;margin:auto;padding:26px 22px 45vh;font-family:"Noto Naskh Arabic","Geeza Pro","Traditional Arabic",serif;font-weight:400;font-size:var(--fs,21px);line-height:1.95;overflow-wrap:anywhere}
#rdB[lang=fr]{font-family:Georgia,"Times New Roman",serif;line-height:1.7}#rdB p{margin:0 0 .85em}#rdB h3{font:600 1.18em/1.6 "El Messiri","Readex Pro",serif;color:var(--rh);margin:1.5em 0 .7em}#rdB section:first-of-type h3:first-child{margin-top:0}
#rdB .s.now{background:var(--rs);border-radius:4px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
#rdB .s.mk::before{content:"";display:inline-block;width:.5em;height:.95em;margin-inline-end:.35em;vertical-align:-.1em;background:#f0764f;clip-path:polygon(0 0,100% 0,100% 100%,50% 72%,0 100%)}
#rdB .pv{display:block;margin:0 auto 22px;background:none;color:inherit;box-shadow:inset 0 0 0 1.5px currentColor;opacity:.75;font-size:15px}#rdB .fin{text-align:center;opacity:.7;font-size:.85em;margin-top:2em}
#rdX{position:absolute;inset:auto 0 0;max-height:82%;display:flex;flex-direction:column;background:#0f343b;color:var(--foam);border-radius:22px 22px 0 0;padding:16px max(16px,5vw) calc(16px + env(safe-area-inset-bottom,0px));gap:14px;box-shadow:0 -14px 40px rgba(0,0,0,.45)}
#rdX .in{width:100%;max-width:640px;min-height:0;display:flex;flex-direction:column;gap:14px}#rdX h2{font-size:22px}#rdX .ls{overflow-y:auto;display:grid;gap:4px;min-height:0;align-content:start}
#rdX .it{display:flex;gap:6px}#rdX .it>button:first-child{flex:1;justify-content:flex-start;text-align:start;background:none;font-weight:400;padding:10px 12px;line-height:1.5}#rdX .it>button:first-child>span{display:block;width:100%;overflow-wrap:anywhere}#rdX .it[aria-current=true]>button:first-child{background:var(--mid)}#rdX .it small{display:block;color:var(--dim);font-size:13px;font-weight:300}#rdX .it .x{background:none;color:var(--dim);font-size:14px;padding:0 10px}
#rdV{position:absolute;inset:0;background:rgba(3,14,17,.5)}
#rdM{position:absolute;inset-inline:16px;bottom:calc(84px + env(safe-area-inset-bottom,0px));margin:auto;max-width:440px;background:var(--foam);color:#13282b;border-radius:12px;padding:11px 16px;text-align:center;font-size:15px;box-shadow:0 6px 24px rgba(0,0,0,.35)}
@media(max-width:400px){#rd .bot .tx{display:none}}`));

/* ---- Bouton et avancement sur la page du livre ---- */
const btn = el('button', '', 'اقرأ الكتاب', { id: 'read' }), at = el('p', 'dim', '', { id: 'readAt' }); btn.hidden = at.hidden = true; $('go').after(btn); $('go').parentElement.after(at);
const id = () => `${R.book.id}|${R.mode}`, pos = () => ls.get('read.' + id(), null), marks = () => ls.get('marks.' + id(), []);
const pct = x => x < .01 && x > 0 ? 1 : Math.floor(x * 100);
function side() {
  const b = R.book, ok = b && !b.audio && R.list.length; btn.hidden = !ok; const q = ok && pos(), p = q && q.f > .0005 ? q : null, M = ok ? marks().length : 0; at.hidden = !p && !M; if (!ok) return;
  btn.textContent = p?.f > .995 ? 'اقرأ من جديد' : p ? 'تابع القراءة' : R.mode === 'sum' ? 'اقرأ الملخّص' : 'اقرأ الكتاب';
  at.textContent = [p && (p.f > .995 ? 'أنهيت القراءة' : `توقفت في القراءة عند ${pct(p.f)}٪`), M && (M === 1 ? 'لديك مكان محفوظ واحد' : M === 2 ? 'لديك مكانان محفوظان' : `لديك ${M} ${M < 11 ? 'أماكن محفوظة' : 'مكانا محفوظا'}`)].filter(Boolean).join('، ') + '.';
}
btn.onclick = () => { const p = pos(); openAt(p?.f > .995 ? null : p); };

/* ---- Écran de lecture ---- */
const conf = { fs: 21, theme: 'night', track: false, ...ls.get('reader', {}) }, save = () => ls.set('reader', conf), SIZES = [16, 18, 21, 24, 28, 33];
let rd, S, B, L, key, cum, total, last, cur = null, font = false, lock, saver, pushed = false, rtl;
const lens = new WeakMap(), maps = new WeakMap(), memo = (m, k, f) => { if (!m.has(k)) m.set(k, f()); return m.get(k); }; // hors du livre, pour ne pas alourdir ce qui est enregistré
const len = p => memo(lens, p, () => p.p.reduce((a, x) => a + x.length + 1, 0));
function build() {
  rd = el('div', '', undefined, { id: 'rd', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'قراءة الكتاب' });
  const top = el('div', 'rb top'), bot = el('div', 'rb bot'), close = el('button', '', undefined, { 'aria-label': 'أغلق القراءة' }), aa = el('button', '', 'خط', { 'aria-label': 'حجم الخط والألوان' }), idx = el('button', '', undefined, { 'aria-label': 'الفهرس والأماكن المحفوظة' });
  close.append(svg('M5 5l14 14M19 5L5 19')); idx.append(svg('M4 6h16M4 12h16M4 18h10')); aa.style.fontWeight = 600; top.append(close, el('span', '', '', { id: 'rdT', dir: 'auto' }), aa, idx);
  const mk = el('button', '', undefined, { id: 'rdK' }), hear = el('button', '', undefined, { id: 'rdH' }); bot.append(mk, el('span', '', '', { id: 'rdP', role: 'status' }), hear);
  S = el('div', '', undefined, { id: 'rdS', tabindex: '-1' }); B = el('div', '', undefined, { id: 'rdB' }); S.append(B); rd.append(top, S, bot); document.body.append(rd);
  close.onclick = shut; aa.onclick = looks; idx.onclick = () => index('parts'); mk.onclick = mark; hear.onclick = hearHere; S.onscroll = scrolled;
}
const paint = () => { rd.dataset.theme = conf.theme; B.style.setProperty('--fs', conf.fs + 'px'); };
function section(i) { // une partie du livre ; chaque phrase garde sa place dans le paragraphe
  const s = el('section'); s.dataset.i = i;
  L[i].p.forEach((raw, j) => { const h = raw[0] === '\u0001', t = h ? raw.slice(1) : raw, e = el(h || isHead(t) ? 'h3' : 'p'); let c = 0; const P = h ? [t] : sentences(t); P.forEach((x, n) => { const q = el('span', 's', x + (n < P.length - 1 ? ' ' : '')); q.dataset.j = j; q.dataset.c = c; c += x.length + 1; e.append(q); }); s.append(e); });
  return s;
}
const first = () => +B.querySelector('section').dataset.i, lastI = () => +[...B.querySelectorAll('section')].pop().dataset.i;
function more() { while (lastI() + 1 < L.length && S.scrollHeight - S.scrollTop - S.clientHeight < 2400) { B.insertBefore(section(lastI() + 1), B.querySelector('.fin')); dress(); } const f = B.querySelector('.fin'); f.hidden = lastI() + 1 < L.length; }
function show(p) { // ouvrir à un endroit précis, quelle que soit la taille du texte
  const i = Math.min(p?.i || 0, L.length - 1); B.replaceChildren(); const pv = el('button', 'pv', 'اعرض الجزء السابق'); pv.hidden = !i; pv.onclick = () => { const h = S.scrollHeight, y = S.scrollTop, k = first() - 1; B.insertBefore(section(k), B.querySelector('section')); dress(); pv.hidden = !k; S.scrollTop = y + S.scrollHeight - h; };
  const fin = el('p', 'fin', R.mode === 'sum' ? 'انتهى الملخّص' : 'انتهى الكتاب'); B.append(pv, section(i), fin); dress(); S.scrollTop = 0; more(); const q = p && spot(p); if (q && (p.j || p.c)) S.scrollTop = q.getBoundingClientRect().top - S.getBoundingClientRect().top + S.scrollTop - 18; else if (i) S.scrollTop = B.querySelector('section').offsetTop - B.offsetTop - 10; more(); locate(); bar();
}
function spot({ i, j = 0, c = 0 }) { const s = B.querySelector(`section[data-i="${i}"]`); let r = null; if (s) for (const q of s.querySelectorAll(`[data-j="${j}"]`)) if (+q.dataset.c <= c) r = q; return r; }
function locate() { // première phrase visible
  const y = S.getBoundingClientRect().top + 12; let hit = null;
  for (const s of B.querySelectorAll('section')) { const r = s.getBoundingClientRect(); if (r.bottom < y) continue; for (const e of s.children) { if (e.getBoundingClientRect().bottom < y) continue; for (const q of e.children) { const b = q.getBoundingClientRect(); if (b.bottom > y) { hit = [s, q]; break; } } if (hit) break; } if (hit) break; }
  if (!hit) return cur; for (let n; (n = hit[1].nextElementSibling) && n.getClientRects()[0]?.top < y + 14;) hit[1] = n; // phrase qui commence sur la ligne du haut : sinon la place reculerait à chaque ouverture
  const i = +hit[0].dataset.i, j = +hit[1].dataset.j, c = +hit[1].dataset.c; let n = cum[i] + c; for (let k = 0; k < j; k++) n += L[i].p[k].length + 1;
  const end = S.scrollTop + S.clientHeight > S.scrollHeight - innerHeight * .46 && lastI() === L.length - 1; return cur = { i, j, c, f: end ? 1 : n / total, q: hit[1] };
}
const keep = () => { if (cur && key) ls.set('read.' + key, { i: cur.i, j: cur.j, c: cur.c, f: cur.f, t: Date.now() }); };
let tick = 0; function scrolled() { if (tick) return; tick = requestAnimationFrame(() => { tick = 0; if (!rd) return; more(); locate(); bar(); clearTimeout(saver); saver = setTimeout(keep, 250); }); }
const here = () => { if (!cur) return -1; const r = S.getBoundingClientRect(); return marks().findIndex(m => { const q = spot(m); if (!q) return false; const b = q.getBoundingClientRect(); return b.bottom > r.top && b.top < r.bottom - 20; }); };
function bar() {
  if (!cur) return; $('rdT').textContent = L[cur.i].title; const left = total * (1 - cur.f) / 1000; $('rdP').textContent = cur.f >= 1 ? '100٪' : `${pct(cur.f)}٪${left > 1 ? `، يبقى ${R.mins(left)}` : ''}`;
  const on = here() >= 0, k = $('rdK'); if (k.dataset.on !== String(on)) { k.dataset.on = on; k.className = on ? 'on' : ''; k.setAttribute('aria-pressed', on); k.replaceChildren(svg('M6 3h12v18l-6-5-6 5z', on), el('span', '', on ? 'محفوظ' : 'احفظ مكاني')); }
  const P = R.playing, mine = P && P.k?.startsWith(key + '|') && au.src, t = mine ? (au.paused ? 'واصل' : 'أوقف') : 'استمع', h = $('rdH'); if (h.dataset.t !== t) { h.dataset.t = t; h.replaceChildren(svg(t === 'أوقف' ? 'M8 5v14M16 5v14' : 'M7 4l13 8-13 8z', t !== 'أوقف'), el('span', 'tx', t)); h.setAttribute('aria-label', t === 'استمع' ? 'استمع من هنا' : t === 'أوقف' ? 'أوقف الصوت' : 'واصل الاستماع'); }
}
function dress() { for (const q of B.querySelectorAll('.mk')) q.classList.remove('mk'); for (const m of marks()) spot(m)?.classList.add('mk'); }
function mark() {
  locate(); const M = marks(), n = here(); if (n >= 0) { const [x] = M.splice(n, 1); ls.set('marks.' + key, M); dress(); bar(); return say_('أزلت هذا المكان من المحفوظات.', () => { const N = marks(); N.push(x); ls.set('marks.' + key, N); dress(); bar(); }); }
  M.push({ i: cur.i, j: cur.j, c: cur.c, f: cur.f, s: cur.q.textContent.trim().slice(0, 90), t: Date.now() }); ls.set('marks.' + key, M); keep(); dress(); bar(); say_('حُفظ مكانك. تجده في الفهرس متى أردت.');
}
let mt; function say_(t, undo) { $('rdM')?.remove(); if (!rd) return; const m = el('div', '', t, { id: 'rdM', role: 'status' }); if (undo) { const u = el('button', '', 'تراجع'); u.style.cssText = 'background:none;color:#9a3d1f;min-height:0;padding:0 10px;text-decoration:underline'; u.onclick = () => { undo(); m.remove(); }; m.append(u); } rd.append(m); clearTimeout(mt); mt = setTimeout(() => m.remove(), undo ? 6000 : 3200); }

/* ---- Feuilles : index, apparence, écoute ---- */
function sheet(title, ...kids) { unsheet(); const v = el('div', '', undefined, { id: 'rdV' }), x = el('div', '', undefined, { id: 'rdX' }), w = el('div', 'in'), r = el('div', 'row'), c = el('button', 'ghost', 'أغلق'); r.style.justifyContent = 'space-between'; r.append(el('h2', '', title), c); w.append(r, ...kids); w.style.margin = '0 auto'; x.append(w); v.onclick = c.onclick = unsheet; rd.append(v, x); return x; }
const unsheet = () => { $('rdV')?.remove(); $('rdX')?.remove(); };
const go = p => { unsheet(); keep(); show(p); keep(); };
function index(tab) {
  const T = el('div', 'tabs', undefined, { role: 'tablist' }), list = el('div', 'ls'), M = marks(); for (const [k, t] of [['parts', 'الأجزاء'], ['marks', `أماكني${M.length ? ` (${M.length})` : ''}`]]) { const b = el('button', '', t, { role: 'tab', 'aria-selected': k === tab }); b.onclick = () => index(k); T.append(b); }
  const item = (t, sub, on, f, del) => { const d = el('div', 'it'), b = el('button'), s = el('span', '', t, { dir: 'auto' }); if (sub) s.append(el('small', '', sub, { dir: 'rtl' })); b.append(s); b.onclick = f; d.append(b); if (on) d.setAttribute('aria-current', 'true'); if (del) { const x = el('button', 'x', 'حذف', { 'aria-label': 'احذف هذا المكان' }); x.onclick = del; d.append(x); } return d; };
  if (tab === 'parts') list.append(...L.map((p, i) => item(p.title, '', cur?.i === i, () => go({ i }))));
  else if (!M.length) list.append(el('p', 'dim', 'لم تحفظ أي مكان بعد. اضغط «احفظ مكاني» أثناء القراءة، وستجد المكان هنا.'));
  else list.append(...M.map((m, n) => ({ m, n })).sort((a, b) => a.m.f - b.m.f).map(({ m, n }) => item('«' + m.s + (m.s.length > 88 ? '…' : '') + '»', `${pct(m.f)}٪، ${L[m.i]?.title || ''}، ${new Date(m.t).toLocaleDateString('ar-u-nu-latn', { day: 'numeric', month: 'long' })}`, false, () => go(m), () => { const N = marks(); N.splice(n, 1); ls.set('marks.' + key, N); dress(); bar(); index('marks'); })));
  sheet('الفهرس', T, list); list.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
}
function looks() {
  const again = f => { const p = { i: cur.i, j: cur.j, c: cur.c }; f(); save(); paint(); const q = spot(p); if (q) S.scrollTop += q.getBoundingClientRect().top - S.getBoundingClientRect().top - 18; more(); locate(); bar(); looks(); };
  const n = SIZES.indexOf(conf.fs), a = el('button', '', 'أصغر'), z = el('button', '', 'أكبر'), rz = el('div', 'seg'); a.disabled = n <= 0; z.disabled = n >= SIZES.length - 1; a.onclick = () => again(() => { conf.fs = SIZES[Math.max(0, n - 1)]; }); z.onclick = () => again(() => { conf.fs = SIZES[Math.min(SIZES.length - 1, n + 1)]; }); rz.append(a, z);
  const th = el('div', 'seg'); for (const [k, t] of [['night', 'ليلي'], ['paper', 'ورقي'], ['white', 'أبيض']]) { const b = el('button', '', t, { 'aria-pressed': conf.theme === k }); b.onclick = () => again(() => { conf.theme = k; }); th.append(b); }
  const tr = el('label', 'chk'), ck = el('input', '', undefined, { type: 'checkbox' }), lab = (t, x) => { const d = el('div', 'lab'); d.append(el('span', '', t), x); return d; }; ck.checked = conf.track; ck.onchange = () => { conf.track = ck.checked; save(); follow(); }; const tx = el('span', '', 'تتبّع النص مع الراوي عند الاستماع'); tx.append(el('small', 'dim', 'تقريبي، وقد يسبق الصوت أو يتأخر قليلا.')); tx.lastChild.style.display = 'block'; tr.append(ck, tx);
  sheet('شكل القراءة', lab('حجم الخط', rz), lab('لون الصفحة', th), tr);
}
/* Poids d'un texte lu à voix haute : lettres, pauses de ponctuation, chiffres */
const weigh = t => t.replace(/[\u064B-\u0652\u0670\u0001]/g, '').length + (t.match(/[.!?؟؛:]/g)?.length || 0) * 9 + (t.match(/[،,]/g)?.length || 0) * 4 + (t.match(/[\d٠-٩]/g)?.length || 0) * 5;
const map = i => memo(maps, L[i], () => { let n = 0; const o = []; L[i].p.forEach((raw, j) => { const h = raw[0] === '\u0001', t = h ? raw.slice(1) : raw; let c = 0; for (const x of h ? [t] : sentences(t)) { o.push({ j, c, n }); n += weigh(x); c += x.length + 1; } n += 12; }); return { o, n }; });
const timeOf = (p, d) => { const { o, n } = map(p.i); let w = 0; for (const x of o) if (x.j < p.j || x.j === p.j && x.c <= p.c) w = x.n; return .4 + Math.max(0, d - 1.9) * w / n; };
function hearHere() {
  const P = R.playing; if (P && P.k?.startsWith(key + '|') && au.src && (!au.paused || P.i === cur.i)) return au.paused ? au.play().catch(() => {}) : au.pause();
  const k = key + '|' + cur.i, d = R.have[k], start = () => { unsheet(); if (d) { const t = timeOf(cur, d); ls.set('pos.' + k, t > 5 ? t : 0); } R.listen(cur.i); };
  if (d) return start(); if (!G.key.get()) { shut(); return setTimeout(() => R.listen(cur.i), 60); }
  const y = el('button', 'hot', 'حوّل واستمع'), n = el('button', 'ghost', 'أكمل القراءة فقط'), r = el('div', 'row'); y.onclick = start; n.onclick = unsheet; r.append(y, n); sheet('هذا الجزء بلا صوت بعد', el('p', '', 'يمكن تحويله الآن والاستماع إليه من بدايته وأنت تقرأ. سيستهلك ذلك من حصتك في Google.'), r);
}
let nowQ = null; function follow() {
  if (!rd) return; const P = R.playing, k = P?.k, d = k && R.have[k]; let q = null; if (conf.track && k?.startsWith(key + '|') && d && !au.ended) { const { o, n } = map(P.i), w = Math.max(0, au.currentTime - .4) / Math.max(1, d - 1.9) * n; let x = o[0]; for (const y of o) { if (y.n > w) break; x = y; } const p = { i: P.i, j: x.j, c: x.c }; q = spot(p); if (!q && !au.paused) { show(p); q = spot(p); } }
  if (q === nowQ) return; nowQ?.classList.remove('now'); nowQ = q; if (!q) return; q.classList.add('now'); const r = S.getBoundingClientRect(), b = q.getBoundingClientRect(); if (!au.paused && (b.top < r.top + 20 || b.bottom > r.top + r.height * .62)) S.scrollTo({ top: S.scrollTop + b.top - r.top - r.height * .28, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
function openAt(p) {
  if (rd) return; if (!font) { font = true; document.head.append(el('link', '', undefined, { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600&display=swap' })); }
  L = R.list; key = id(); cum = []; total = 0; for (const x of L) { cum.push(total); total += len(x); } build(); paint(); B.lang = R.book.lang; B.dir = R.book.lang === 'ar' ? 'rtl' : 'ltr'; document.documentElement.style.overflow = 'hidden'; cur = null; show(p); keep(); follow(); S.focus({ preventScroll: true }); awake();
  if (p && p.f > 0) say_(`تابعت من حيث توقفت، عند ${pct(p.f)}٪.`); try { history.pushState({ rd: 1 }, ''); pushed = true; } catch {} document.fonts?.ready.then(() => { if (rd && cur && !S.dataset.m) { const q = spot(cur); if (q) S.scrollTop += q.getBoundingClientRect().top - S.getBoundingClientRect().top - 18; } }); for (const e of ['touchstart', 'wheel']) S.addEventListener(e, () => { S.dataset.m = 1; }, { passive: true, once: true });
}
function gone() { if (!rd) return; clearTimeout(saver); locate(); keep(); rd.remove(); rd = null; nowQ = null; document.documentElement.style.overflow = ''; lock?.release?.().catch(() => {}); lock = null; side(); R.books(); btn.focus({ preventScroll: true }); }
function shut() { if (pushed) { pushed = false; history.back(); } gone(); }
addEventListener('popstate', () => { pushed = false; gone(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && rd) $('rdX') ? unsheet() : shut(); });
document.addEventListener('visibilitychange', () => { if (!rd) return; if (document.hidden) { locate(); keep(); } else awake(); }); addEventListener('pagehide', () => { if (rd) { locate(); keep(); } });
R.hook = (k, t) => { if (k === 'draw') { side(); if (rd) bar(); } else if (k === 'time') follow(); else if (k === 'note' && rd && t) say_(t); };
side();
})();
