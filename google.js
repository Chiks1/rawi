/* Dialogue avec Google : voix (Gemini 3.8 TTS) et texte, avec la clé de l'utilisateur, gardée sur cet appareil */
const G = (() => {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta', TTS = 'gemini-3.8-flash-tts', TEXT = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
  const store = { get() { try { return localStorage.getItem('rawi.key') || ''; } catch { return store.m || ''; } }, set(k) { store.m = k; try { k ? localStorage.setItem('rawi.key', k) : localStorage.removeItem('rawi.key'); } catch {} } };
  const err = (code, message, x = {}) => Object.assign(new Error(message || code), { code }, x);
  const drop = new Set(); // champs que le service refuserait : on les retire et on recommence
  const wait = t => { // « retry in 1h28m19s », "retryDelay": "34s"
    const m = t.match(/retry (?:in|after)\s+(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?!s))?\s*(?:([\d.]+)\s*s)?/i), d = t.match(/"retryDelay"\s*:\s*"([\d.]+)s"/); const s = m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; return s || (d ? +d[1] : 0);
  };
  function fail(status, text) {
    let msg = text; try { const j = JSON.parse(text), e = (Array.isArray(j) ? j[0] : j).error; msg = e?.message || text; } catch {}
    if (status === 429 || /RESOURCE_EXHAUSTED|rate_limit/i.test(text)) { const s = wait(text), day = /per[\s_-]*day|PerDay|\bRPD\b|daily|limit:\s*0\b/i.test(text) || s > 600; return err(day ? 'quota' : 'busy', msg, { s: s || 30, zero: /limit:\s*0\b/i.test(text) }); }
    if (/location is not supported|FAILED_PRECONDITION.*location/i.test(text)) return err('region', msg);
    if (status === 401 || status === 403 || /API.?key|API_KEY|credential|authenticat/i.test(msg)) return err('key', msg);
    if (/prohibited|blocked|safety|policy/i.test(msg)) return err('blocked', msg);
    if (status === 404) return err('missing', msg);
    if (status >= 500 || status === 408) return err('net', msg);
    return err('bad', msg);
  }
  async function call(body, on, signal) {
    const key = store.get(); if (!key) throw err('nokey');
    const ctl = new AbortController(), kill = () => ctl.abort(); signal?.addEventListener('abort', kill); if (signal?.aborted) kill();
    let dog; const pat = () => { clearTimeout(dog); dog = setTimeout(kill, 150000); }; pat();
    try {
      const b = { ...body, stream: true, store: false }; for (const k of drop) delete b[k];
      let r; try { r = await fetch(BASE + '/interactions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(b), signal: ctl.signal }); } catch (e) { throw err(signal?.aborted ? 'stop' : 'net', e.message); }
      if (!r.ok) { const t = await r.text().catch(() => ''); const e = fail(r.status, t); if (r.status === 400 && e.code === 'bad') for (const k of ['store', 'stream']) if (!drop.has(k) && new RegExp(`\\b${k}\\b`, 'i').test(t)) { drop.add(k); return await call(body, on, signal); } throw e; }
      if (!/event-stream/.test(r.headers.get('content-type') || '')) { const j = await r.json(); for (const s of j.steps || j.outputs || []) for (const c of s.content || [s]) on(c, true); return j.status || 'completed'; }
      const rd = r.body.getReader(), td = new TextDecoder(); let buf = '', status = '', seen = false;
      const line = l => {
        if (!l.startsWith('data:')) return; const d = l.slice(5).trim(); if (!d || d === '[DONE]') return; let e; try { e = JSON.parse(d); } catch { return; }
        const t = e.event_type || e.type; if (t === 'step.delta' || t === 'content.delta') { if (e.delta) { seen = true; on(e.delta); } }
        else if (t === 'error' || e.error) throw fail(+e.error?.code || 0, JSON.stringify(e));
        else if (e.interaction) { status = e.interaction.status || status; if (!seen && status !== 'in_progress') for (const s of e.interaction.steps || []) if (s.type === 'model_output') for (const c of s.content || []) on(c, true); }
      };
      for (;;) { let x; try { x = await rd.read(); } catch (e) { throw err(signal?.aborted ? 'stop' : 'net', e.message); } if (x.done) break; pat(); buf += td.decode(x.value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1); line(l); } }
      if (buf) line(buf.trim()); if (status === 'failed') throw err('blocked', 'failed'); return status;
    } finally { clearTimeout(dog); signal?.removeEventListener('abort', kill); }
  }
  let left = new Uint8Array(0);
  const bytes = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
  const wav = u => { // charge utile d'un WAV, ou PCM brut tel quel
    if (u.length < 44 || String.fromCharCode(...u.subarray(0, 4)) !== 'RIFF') return null; const v = new DataView(u.buffer, u.byteOffset, u.byteLength); let p = 12, rate = 24000;
    while (p + 8 <= u.length) { const id = String.fromCharCode(...u.subarray(p, p + 4)), n = v.getUint32(p + 4, true); if (id === 'fmt ') rate = v.getUint32(p + 12, true); if (id === 'data') return { pcm: u.subarray(p + 8, n && n < u.length ? Math.min(u.length, p + 8 + n) : u.length), rate }; p += 8 + n + (n & 1); } return null;
  };
  return {
    key: store, TTS, fail, wait,
    /* Lit un texte ; onPcm reçoit des échantillons 16 bits au fil de l'eau */
    async speak(text, { voice, style, signal }, onPcm) {
      let rest = new Uint8Array(0), sec = 0, rate0 = 24000, head = true;
      const c = { type: 'text', text }; if (style) c.annotations = [{ type: 'speech_metadata', style }];
      const status = await call({ model: TTS, input: [c], response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice }] } }, d => {
        if (d.type !== 'audio' || !d.data) return; let u = bytes(d.data), rate = d.sample_rate || rate0; if (head) { const w = wav(u); if (w) { u = w.pcm; rate = w.rate; } rate0 = rate; head = false; }
        const all = new Uint8Array(rest.length + u.length); all.set(rest); all.set(u, rest.length); const n = all.length & ~1; rest = all.slice(n); if (!n) return; const buf = all.slice(0, n).buffer; sec += n / 2 / rate; onPcm(buf, rate, sec);
      }, signal);
      return { sec, status };
    },
    async write(prompt, { signal, onText } = {}) {
      let last; for (const model of TEXT) { let t = ''; try { await call({ model, input: prompt }, d => { if (d.type === 'text' && d.text) { t += d.text; onText?.(t); } }, signal); if (t.trim()) return t; last = err('blocked', 'empty'); } catch (e) { last = e; if (e.code !== 'missing' && e.code !== 'quota' && e.code !== 'bad') throw e; } } throw last;
    },
    async check(name) { // vérifie la clé sans consommer de lecture ; dit si la voix existe
      let r; try { r = await fetch(`${BASE}/voices?page_size=20&search=${encodeURIComponent(name)}`, { headers: { 'x-goog-api-key': store.get() } }); } catch (e) { throw err('net', e.message); }
      const t = await r.text(); if (!r.ok) throw fail(r.status, t); const v = (JSON.parse(t).voices || []).find(v => (v.display_name || v.id || '').toLowerCase() === name.toLowerCase()); return v?.id || null;
    }
  };
})();
