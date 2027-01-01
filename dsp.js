/* Son : voix de Google à 24 kHz, ambiance synthétisée à la même fréquence, MP3 stéréo */
const SR = 24000;
class Ambience {
  constructor(kind, t0) { this.k = kind; this.n = Math.round(t0 * SR); this.s = [0x1234567, 0x89abcdf]; this.f = [new Float32Array(6), new Float32Array(6)]; }
  rnd(c) { let s = this.s[c]; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s[c] = s; return s / 2147483648; }
  swell(t, per, ph) { const x = ((t / per + ph) % 1 + 1) % 1; const y = x < .38 ? x / .38 : 1 - (x - .38) / .62; return y * y * (3 - 2 * y); }
  step(out) {
    const t = this.n / SR, k = this.k;
    if ((this.n & 31) === 0 || !this.a) {
      if (k === 'sea') { const slow = .75 + .25 * Math.sin(t / 23); this.a = [this.swell(t, 11.3, 0) * slow, this.swell(t, 11.3, .06) * slow]; this.b = [this.swell(t, 7.9, .45), this.swell(t, 7.9, .38)]; }
      else this.a = [.45 + .3 * Math.sin(t / 5.1) + .25 * Math.sin(t / 2.3 + 1), .45 + .3 * Math.sin(t / 5.1 + .5) + .25 * Math.sin(t / 2.7)];
    }
    for (let c = 0; c < 2; c++) {
      const w = this.rnd(c), f = this.f[c]; let v;
      if (k === 'sea') { f[0] += .018 * (w - f[0]); f[1] += .018 * (f[0] - f[1]); f[2] += (.05 + .16 * this.a[c]) * (w - f[2]); f[3] += .45 * (w - f[3]); v = f[1] * 2.6 * (.5 + .5 * this.b[c]) + f[2] * (.05 + .55 * this.a[c]) + (w - f[3]) * .07 * this.a[c] * this.a[c] + f[2] * .16 * this.b[c]; }
      else if (k === 'rain') { f[0] += .5 * (w - f[0]); f[1] += .04 * (f[0] - f[1]); f[2] += .01 * (w - f[2]); v = (f[0] - f[1]) * .2 + f[2] * .9; if (this.rnd(c) > .99985) f[4] = .5; if (f[4] > .001) { v += f[0] * f[4]; f[4] *= .985; } }
      else { const g = this.a[c]; f[0] += (.02 + .05 * g) * (w - f[0]); f[1] += (.02 + .05 * g) * (f[0] - f[1]); v = f[1] * (.8 + 1.5 * g); }
      out[c] = v * this.g;
    }
    this.n++;
  }
  fill(L, R) { if (this.k === 'none' || !this.g) return; const o = this.o ||= [0, 0]; for (let i = 0; i < L.length; i++) { this.step(o); L[i] += o[0]; R[i] += o[1]; } }
}
class MixEncoder {
  constructor(amb, level, at) { this.a = new Ambience(amb, at); this.a.g = level; this.e = new lamejs.Mp3Encoder(2, SR, 80); this.out = []; this.bytes = 0; this.len = 0; this.voice = 0; this.first = true; this.wait = []; this.wn = 0; this.g = 0; this.en = 0; this.nn = 0; this.pk = .05; }
  speech(x) { this.voice += x.length; this.wait.push(x); this.wn += x.length; if (this.wn >= SR * 1.5) this.drain(); }
  drain() { // niveau régulier : le gain suit lentement la voix, sans pomper
    if (!this.wn) return; const v = new Float32Array(this.wn); let o = 0; for (const x of this.wait) { v.set(x, o); o += x.length; } this.wait = []; this.wn = 0;
    for (let i = 0; i < v.length; i++) { const a = Math.abs(v[i]); if (a > .01) { this.en += a * a; this.nn++; } if (a > this.pk) this.pk = a; }
    const g1 = this.nn > SR / 4 ? Math.min(.12 / Math.sqrt(this.en / this.nn + 1e-9), .9 / this.pk, 4) : this.g || 1, g0 = this.g || g1;
    for (let i = 0; i < v.length; i++) v[i] *= g0 + (g1 - g0) * i / v.length; this.g = g1; this.push(v);
  }
  push(v, fade) {
    const N = v.length, L = Float32Array.from(v), R = Float32Array.from(v); this.a.fill(L, R);
    if (this.first) { this.first = false; const f = Math.min(N, 5000); for (let i = 0; i < f; i++) { L[i] *= i / f; R[i] *= i / f; } }
    const l = new Int16Array(N), r = new Int16Array(N), lim = x => { const a = Math.abs(x); return (a < .8 ? x : Math.sign(x) * (.8 + .19 * Math.tanh((a - .8) / .19))) * 32767; };
    for (let i = 0; i < N; i++) { const f = fade ? 1 - i / N : 1; l[i] = lim(L[i] * f); r[i] = lim(R[i] * f); }
    for (let i = 0; i < N; i += 1152) this.add(this.e.encodeBuffer(l.subarray(i, i + 1152), r.subarray(i, i + 1152))); this.len += N;
  }
  add(b) { if (b.length) { this.out.push(new Uint8Array(b)); this.bytes += b.length; } }
  silence(s, fade) { this.drain(); this.push(new Float32Array(Math.round(s * SR)), fade); }
  take() { const m = new Uint8Array(this.bytes); let o = 0; for (const x of this.out) { m.set(x, o); o += x.length; } this.out = []; this.bytes = 0; return m.buffer; }
  end() { this.silence(1.5, true); this.add(this.e.flush()); }
}
