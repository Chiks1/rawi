/* Mixage et MP3 dans un fil séparé ; plusieurs parties peuvent avancer en même temps */
importScripts('lame.js', 'dsp.js');
const jobs = new Map();
const floats = (buf, rate) => { // PCM 16 bits -> flottants, ramenés à 24 kHz si besoin
  const s = new Int16Array(buf), k = rate / SR, n = Math.floor(s.length / k), o = new Float32Array(n);
  if (k === 1) for (let i = 0; i < n; i++) o[i] = s[i] / 32768; else for (let i = 0; i < n; i++) { const x = i * k, a = x | 0; o[i] = (s[a] + ((s[a + 1] ?? s[a]) - s[a]) * (x - a)) / 32768; } return o;
};
self.onmessage = ({ data: m }) => {
  if (m.type === 'start') { const e = new MixEncoder(m.amb, m.level, m.at); e.silence(m.lead ?? .4); jobs.set(m.id, e); return; }
  if (m.type === 'drop') { jobs.delete(m.id); return; }
  const e = jobs.get(m.id); if (!e) return; const last = m.type === 'end';
  if (m.type === 'pcm') e.speech(floats(m.buf, m.rate)); else if (m.type === 'gap') e.silence(m.sec); else if (last) { e.end(); jobs.delete(m.id); }
  if (last || e.bytes > 12000) { const b = e.take(); self.postMessage({ id: m.id, last, dur: e.len / SR, mp3: b }, [b]); }
};
