/* Lecture des fichiers et préparation du texte */
const lib = {};
const script = src => lib[src] ||= new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete lib[src]; ko(new Error('lib')); }; document.head.append(s); });

const clean = s => s.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD\u0640]/g, '').replace(/[ \t\u00A0]+/g, ' ').trim();
const langOf = t => { const s = t.slice(0, 60000); return (s.match(/[\u0621-\u064A]/g) || []).length >= (s.match(/[A-Za-zÀ-ÿ]/g) || []).length ? 'ar' : 'fr'; };

async function readPdf(buf, tick) {
  await script('pdf.min.js');
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
  const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise, pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n), tc = await pg.getTextContent(), rows = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || Math.abs(it.transform[1]) || 10;
      let r = rows.find(r => Math.abs(r.y - y) < h * .45); if (!r) rows.push(r = { y, h, it: [] });
      r.h = Math.max(r.h, h); r.it.push({ x, w: it.width, s: it.str, e: x + it.width });
    }
    rows.sort((a, b) => b.y - a.y);
    pages.push(rows.map(r => {
      const rtl = langOf(r.it.map(i => i.s).join('')) === 'ar' && /[\u0600-\u06FF\uFB50-\uFEFF]/.test(r.it.map(i => i.s).join(''));
      r.it.sort((a, b) => rtl ? b.x - a.x : a.x - b.x);
      let s = '', p; for (const i of r.it) { if (p) { const gap = rtl ? p.x - i.e : i.x - p.e; if (gap > r.h * .12 || / $/.test(p.s) || /^ /.test(i.s)) s += ' '; } s += i.s.trim(); p = i; }
      return { s: clean(s), y: r.y, h: r.h, w: Math.max(...r.it.map(i => i.e)) - Math.min(...r.it.map(i => i.x)) };
    }).filter(r => r.s));
    pg.cleanup(); tick(n / doc.numPages);
  }
  doc.destroy();
  // En-têtes, pieds de page et numéros répétés
  const key = s => s.replace(/[\d٠-٩]+/g, '#'), cnt = {};
  for (const p of pages) for (const r of new Set([...p.slice(0, 2), ...p.slice(-2)].map(r => key(r.s)))) cnt[r] = (cnt[r] || 0) + 1;
  const min = Math.max(3, pages.length * .15), paras = []; let cur = '';
  const flush = () => { if (cur.trim()) paras.push(cur.trim()); cur = ''; };
  for (const p of pages) {
    const L = p.filter((r, i) => !((i < 2 || i >= p.length - 2) && cnt[key(r.s)] >= min) && !/^[\s\-–—.()\[\]|\/\d٠-٩]+$/.test(r.s));
    const wide = Math.max(1, ...L.map(r => r.w)), gaps = L.slice(1).map((r, i) => L[i].y - r.y).filter(g => g > 0).sort((a, b) => a - b), med = gaps[gaps.length >> 1] || 0;
    L.forEach((r, i) => {
      if (i && med && L[i - 1].y - r.y > med * 1.45) flush();
      if (isHead(r.s)) { flush(); paras.push(r.s); return; }
      cur = /[a-zà-ÿ]-$/.test(cur) ? cur.slice(0, -1) + r.s : cur + (cur ? ' ' : '') + r.s;
      if (/[.!?؟:…»"]$/.test(r.s) && r.w < wide * .82) flush();
    });
  }
  flush();
  return { paras, pages: pages.length };
}
const xml = (s, t = 'application/xml') => new DOMParser().parseFromString(s, t);
async function readEpub(buf) {
  await script('jszip.min.js');
  const z = await JSZip.loadAsync(buf), get = p => z.file(p)?.async('string');
  const opfPath = xml(await get('META-INF/container.xml')).getElementsByTagName('rootfile')[0].getAttribute('full-path');
  const opf = xml(await get(opfPath)), dir = opfPath.includes('/') ? opfPath.replace(/[^/]*$/, '') : '', items = {}, paras = [];
  for (const i of opf.getElementsByTagNameNS('*', 'item')) items[i.getAttribute('id')] = i;
  for (const r of opf.getElementsByTagNameNS('*', 'itemref')) {
    const it = items[r.getAttribute('idref')]; if (!it || /nav/.test(it.getAttribute('properties') || '')) continue;
    const path = new URL(dir + it.getAttribute('href'), 'http://x/').pathname.slice(1), h = await get(decodeURIComponent(path)) || await get(path); if (!h) continue;
    const d = xml(h, 'text/html'); d.querySelectorAll('script,style,sup,nav').forEach(e => e.remove());
    const B = 'h1,h2,h3,h4,p,li,blockquote,div,td';
    for (const e of d.body.querySelectorAll(B)) if (!e.querySelector(B)) { const s = clean(e.textContent.replace(/\s+/g, ' ')); if (s) paras.push(/^H[123]$/.test(e.tagName) ? '\u0001' + s : s); }
  }
  const t = opf.getElementsByTagNameNS('*', 'title')[0]?.textContent;
  return { paras, title: t && clean(t) };
}
async function readDocx(buf) {
  await script('jszip.min.js');
  const z = await JSZip.loadAsync(buf), d = xml(await z.file('word/document.xml').async('string')), paras = [];
  for (const p of d.getElementsByTagName('w:p')) {
    let s = ''; for (const e of p.getElementsByTagName('*')) if (e.nodeName === 'w:t') s += e.textContent; else if (e.nodeName === 'w:tab' || e.nodeName === 'w:br') s += ' ';
    s = clean(s); const st = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || '';
    if (s) paras.push(/^(Heading|Titre|Title)\s?[12]?$/i.test(st) ? '\u0001' + s : s);
  }
  return { paras };
}
function readTxt(buf) {
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1256').decode(buf); }
  return { paras: fromText(t) };
}
function fromText(t) {
  t = t.replace(/\r\n?/g, '\n');
  const blank = (t.match(/\n\s*\n/g) || []).length, lines = (t.match(/\n/g) || []).length;
  return (blank > 2 && blank < lines / 3 ? t.split(/\n\s*\n/).flatMap(b => { const l = b.split('\n'); return isHead(clean(l[0])) ? [l[0], l.slice(1).join(' ')] : [l.join(' ')]; }) : t.split('\n')).map(clean).filter(Boolean);
}
function isHead(s) {
  if (s.length > 90 || /[.،,؛:]$/.test(s) || /(\.{3,}|…|\s)[\d٠-٩]+$/.test(s) && /\.{3}|…/.test(s)) return false;
  return /^(الفصل|الباب|المبحث|الجزء)\s+(ال)?[\u0621-\u064A\d٠-٩]+/.test(s) && s.split(' ').length < 14 || /^(ال)?(مقدمة|خاتمة|تمهيد|إهداء|توطئة)( \S+){0,3}$/.test(s)
    || /^(chapitre|partie|livre)\s+([ivxlc\d]+|premi|deux|trois|quatr|cinq|six|sept|huit|neuf|dix)/i.test(s) || /^(introduction|conclusion|préface|avant-propos|épilogue|prologue)$/i.test(s);
}
/* Découpe : chapitres, puis morceaux d'environ dix minutes */
function makeParts(paras, lang) {
  const MAX = lang === 'ar' ? 5000 : 8000, chap = []; let c;
  for (const raw of paras) {
    const h = raw[0] === '\u0001', p = h ? raw.slice(1) : raw;
    if (h || isHead(p)) { if (c && c.len < 60 && c.heads < 3) { c.title += (c.title ? ' — ' : '') + p; c.p.push(p); c.len += p.length; c.heads++; } else chap.push(c = { title: p, p: [p], len: p.length, heads: 1 }); }
    else { if (!c) chap.push(c = { title: '', p: [], len: 0, heads: 0 }); c.p.push(p); c.len += p.length; }
  }
  // Chapitres très courts : les regrouper pour ne pas obtenir des centaines de morceaux
  const pack = []; let g;
  for (const k of chap) {
    if (g && g.len + k.len < MAX * .7 && g.len < MAX * .5 && k.len < MAX * .5) { g.p.push(...k.p); g.len += k.len; g.more = 1; } else pack.push(g = k);
  }
  const out = [];
  for (const k of pack) {
    if (k.more && k.title) k.title = k.title.slice(0, 80) + (lang === 'ar' ? ' وما بعده' : ' et suite');
    if (k.len < 3) continue;
    const n = Math.max(1, Math.ceil(k.len / MAX)), size = k.len / n; let b = [], l = 0; const bits = [];
    for (const p of k.p.flatMap(p => p.length > MAX ? sentences(p) : [p])) { b.push(p); l += p.length; if (l >= size && bits.length < n - 1) { bits.push(b); b = []; l = 0; } }
    if (b.length) bits.push(b);
    bits.forEach((b, i) => out.push({ title: (k.title || (lang === 'ar' ? 'البداية' : 'Début')).slice(0, 110) + (bits.length > 1 ? ` (${i + 1}/${bits.length})` : ''), p: b }));
  }
  return out;
}
const IND = '٠١٢٣٤٥٦٧٨٩';
const say = s => s.replace(/[٠-٩]/g, d => IND.indexOf(d)).replace(/https?:\/\/\S+|www\.\S+/g, '').replace(/\[\d+\]|\(\d{1,3}\)/g, '').replace(/[*_#~|<>{}\\^=•●▪■□◆]+/g, ' ').replace(/([.!?؟،,])\1+/g, '$1').replace(/\s+/g, ' ').trim();
function sentences(p) {
  const out = [];
  for (let s of p.split(/(?<=[.!?؟؛…]["»)]?)\s+/)) {
    while (s.length > 220) { // phrase longue : couper à une virgule, sinon à un espace
      let c = -1; for (const m of s.slice(0, 220).matchAll(/[،,:;]\s| - | – /g)) if (m.index > 70) c = m.index + 1;
      if (c < 0) c = s.lastIndexOf(' ', 200); if (c < 40) c = 200;
      out.push(s.slice(0, c)); s = s.slice(c).trim();
    }
    if (s) out.length && s.length < 14 && out[out.length - 1].length < 180 ? out[out.length - 1] += ' ' + s : out.push(s);
  }
  return out;
}
const toItems = paras => paras.flatMap(p => { const s = sentences(say(p)).filter(x => /[\p{L}\d]/u.test(x)); return s.map((t, i) => ({ t, p: i === s.length - 1 })); });

/* Résumé de secours, sans Internet : les phrases les plus représentatives */
function extract(paras, n) {
  const all = paras.map(p => p.replace('\u0001', '')).filter(p => !isHead(p)).flatMap(sentences).filter(s => s.length > 50), f = {};
  const words = s => s.toLowerCase().replace(/[\u064B-\u0652]/g, '').match(/[\p{L}]{4,}/gu) || [];
  for (const s of all) for (const w of new Set(words(s))) f[w] = (f[w] || 0) + 1;
  const block = Math.max(1, all.length / n), out = [];
  for (let i = 0; i < n && i * block < all.length; i++) {
    const g = all.slice(Math.floor(i * block), Math.floor((i + 1) * block)); let best, bs = -1;
    for (const s of g) { const w = words(s), v = w.reduce((a, x) => a + Math.log(1 + f[x]), 0) / (w.length + 6); if (v > bs) { bs = v; best = s; } }
    if (best) out.push(best);
  }
  const res = []; for (let i = 0; i < out.length; i += 4) res.push(out.slice(i, i + 4).join(' ')); return res;
}
