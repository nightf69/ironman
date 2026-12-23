// Le groupe : deux guitares rythmiques, une solo, une basse, une batterie. Compositions originales pour Gerfaut.
// Les cordes sont simulées (Karplus-Strong), passent dans un ampli et un baffle calculés, puis dans une pièce. Tourne dans un Worker.
const TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12);
function hasard(g) { let s = (g % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

class Biquad {
  constructor(t, sr, f, q = 0.707, g = 0) { const w = (TAU * Math.min(f, sr * 0.45)) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = 10 ** (g / 40); let b0, b1, b2, a0, a1, a2; if (t === 'pb') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; } else if (t === 'ph') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; } else if (t === 'bande') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; } else { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; } this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  f(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
const filtre = (b, ...l) => { for (let i = 0; i < b.length; i++) { let x = b[i]; for (const f of l) x = f.f(x); b[i] = x; } return b; };

/** Une corde : bruit d'attaque, ligne à retard, filtre de perte. etouffe 0-1, tire = demi-tons de bend, vib = profondeur du vibrato. */
function corde(out, sr, m, t0, dur, r, { force = 1, etouffe = 0, eclat = 0.6, tire = 0, vib = 0, cents = 0, glisse = 0 } = {}) {
  const f = hz(m + cents / 100), P = sr / f, N = Math.ceil(P * 1.35) + 4, d = new Float32Array(N), pos = Math.max(1, Math.floor(P * (etouffe ? 0.09 : 0.14))); let lp = 0; const n0 = Math.floor(P), br = new Float32Array(n0); let moy = 0;
  for (let i = 0; i < n0; i++) { lp += (r() * 2 - 1 - lp) * (0.35 + 0.6 * eclat); br[i] = lp; moy += lp; } moy /= n0; for (let i = 0; i < n0; i++) d[i] = (br[i] - moy - 0.85 * (br[(i - pos + n0) % n0] - moy)) * force * 0.8;
  const t60 = etouffe ? 0.10 + 0.24 * (1 - etouffe) : Math.min(7, 2.6 * (110 / f) ** 0.45 + 1.4), rho = 10 ** (-3 / (f * t60)), s = etouffe ? 0.36 : 0.16 + 0.12 * (1 - eclat), Pj = P - s; let w = n0 % N, prec = 0; const i0 = Math.max(0, Math.floor(t0 * sr)), L = Math.floor((dur + 0.05) * sr), fin = Math.floor(dur * sr), rel = Math.floor(0.035 * sr);
  for (let i = 0; i < L; i++) {
    const t = i / sr; let k = Pj; if (tire || vib || glisse) { const mont = tire * Math.min(1, t / 0.11) ** 1.6 + (vib && t > 0.16 ? vib * Math.min(1, (t - 0.16) / 0.2) * Math.sin(TAU * 5.6 * t) : 0) - glisse * Math.max(0, 1 - t / 0.07); k = P / 2 ** (mont / 12) - s; }
    let q = w - k; if (q < 0) q += N; const a = Math.floor(q), fr = q - a, x = d[a % N] * (1 - fr) + d[(a + 1) % N] * fr, y = rho * ((1 - s) * x + s * prec); prec = x; d[w] = y; w = (w + 1) % N; const g = i > fin ? Math.max(0, 1 - (i - fin) / rel) : 1; if (i0 + i < out.length) out[i0 + i] += x * g; if (!g) break;
  }
}
/** Ampli à lampes : coupe-bas, médiums en avant, deux étages d'écrêtage doux en double cadence, puis baffle. */
function ampli(b, sr, { gain = 9, voix = 0, aigu = 0 } = {}) {
  const S = sr * 2, h = new Biquad('ph', sr, 125, 0.7), md = new Biquad('cloche', sr, 780 + voix * 120, 0.6, 6), l1 = new Biquad('pb', S, 7200, 0.7), h2 = new Biquad('ph', S, 60, 0.7), l2 = new Biquad('pb', S, 9500, 0.7), cab = [new Biquad('ph', sr, 82, 0.8), new Biquad('cloche', sr, 125, 1.2, 3.4), new Biquad('cloche', sr, 330, 0.7, 1.5), new Biquad('cloche', sr, 1650, 0.9, 2.2), new Biquad('cloche', sr, 2750 + voix * 260, 1.1, 3 + aigu), new Biquad('pb', sr, 5100 + voix * 250, 0.85), new Biquad('pb', sr, 5600, 0.62)]; let av = 0, env = 0;
  for (let i = 0; i < b.length; i++) { const x = md.f(h.f(b[i])); let y = 0; for (let k = 0; k < 2; k++) { let u = k ? x : (x + av) / 2; u *= gain; env += (Math.abs(u) - env) * 0.0006; u -= env * 0.12; u = Math.tanh(u + 0.22) - 0.2165; u = l1.f(h2.f(u)); u = Math.tanh(u * 2.1 - 0.12) + 0.1194; y += l2.f(u) / 2; } av = x; for (const c of cab) y = c.f(y); b[i] = y; }
  return b;
}
/** Pièce : huit peignes amortis et quatre passe-tout, un jeu par oreille. */
function piece(b, sr, taille = 0.8, amort = 0.35, larg = 0) { const C = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], A = [556, 441, 341, 225], k = sr / 44100, o = new Float32Array(b.length); for (const c of C) { const n = Math.floor((c + larg) * k * 0.92), d = new Float32Array(n); let i = 0, l = 0; for (let j = 0; j < b.length; j++) { const y = d[i]; l = y * (1 - amort) + l * amort; d[i] = b[j] + l * taille; o[j] += y; if (++i >= n) i = 0; } } for (const a of A) { const n = Math.floor((a + larg) * k), d = new Float32Array(n); let i = 0; for (let j = 0; j < o.length; j++) { const y = d[i], x = o[j]; d[i] = x + y * 0.5; o[j] = y - x; if (++i >= n) i = 0; } } for (let j = 0; j < o.length; j++) o[j] *= 0.09; return o; }

// ── batterie ──
function batterie(sr, r) {
  const T = (d) => new Float32Array(Math.floor(d * sr)), br = () => r() * 2 - 1, K = {};
  { const b = T(0.5); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr, f = 47 + 130 * Math.exp(-t * 38) + 40 * Math.exp(-t * 9); ph += (TAU * f) / sr; b[i] = Math.tanh(1.9 * Math.sin(ph) * Math.exp(-t * 7.5)) * 0.95 + br() * Math.exp(-t * 260) * 0.55; } filtre(b, new Biquad('cloche', sr, 62, 1.1, 4), new Biquad('cloche', sr, 330, 1, -6), new Biquad('cloche', sr, 3400, 1, 6)); K.gc = b; }
  for (let v = 0; v < 3; v++) { const b = T(0.42), h = new Biquad('ph', sr, 1500, 0.7), m = new Biquad('bande', sr, 950 + v * 60, 0.8); let a = 0, c = 0, d = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; a += (TAU * (188 + 55 * Math.exp(-t * 60))) / sr; c += (TAU * 331) / sr; d += (TAU * 478) / sr; const n = br(); b[i] = (Math.sin(a) * Math.exp(-t * 19) * 0.8 + Math.sin(c) * Math.exp(-t * 30) * 0.35 + Math.sin(d) * Math.exp(-t * 42) * 0.2 + h.f(n) * Math.exp(-t * 15) * 0.62 + m.f(n) * Math.exp(-t * 22) * 1.3 + n * Math.exp(-t * 400) * 0.6) * 0.95; } filtre(b, new Biquad('cloche', sr, 4600, 0.8, 4)); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 1.6) * 0.82; K['cc' + v] = b; }
  const metal = (d, dec, ph, sel) => { const b = T(d), F = [2130, 3170, 4111, 5419, 6863, 8147, 9391].map((f) => f * (0.97 + r() * 0.06)), h = new Biquad('ph', sr, ph, 0.7), h2 = new Biquad('ph', sr, ph, 0.7), P = F.map(() => r()); for (let i = 0; i < b.length; i++) { const t = i / sr; let s = 0; for (let k = 0; k < F.length; k++) { P[k] = (P[k] + F[k] / sr) % 1; s += P[k] < 0.5 ? 1 : -1; } b[i] = h2.f(h.f((s / F.length) * 0.55 + br() * sel)) * dec(t); } return b; };
  for (let v = 0; v < 3; v++) K['hf' + v] = metal(0.12, (t) => Math.exp(-t * (62 - v * 7)) * 0.55, 6800, 0.75); K.ho = metal(0.6, (t) => Math.exp(-t * 6.4) * 0.5, 5600, 0.8); K.cr = metal(2.6, (t) => (Math.exp(-t * 1.9) * 0.5 + Math.exp(-t * 12) * 0.5) * 0.85, 2900, 1); K.cr2 = metal(2.2, (t) => (Math.exp(-t * 2.3) * 0.5 + Math.exp(-t * 14) * 0.5) * 0.85, 3700, 1); K.ri = metal(0.9, (t) => (Math.exp(-t * 5) * 0.25 + Math.exp(-t * 45)) * 0.42, 4600, 0.3);
  [[196, 118], [150, 88], [112, 62]].forEach(([a, b0], k) => { const b = T(0.55); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (TAU * (b0 + (a - b0) * Math.exp(-t * 22))) / sr; b[i] = Math.tanh(Math.sin(ph) * Math.exp(-t * 7.5) * 1.6) * 0.85 + br() * Math.exp(-t * 110) * 0.4; } K['t' + k] = b; }); return K;
}

// ── écriture : accords en notes MIDI, temps en doubles croches ──
const A = { E5: [40, 47, 52], F5: [41, 48, 53], Fd5: [42, 49, 54], G5: [43, 50, 55], Ab5: [44, 51, 56], A5: [45, 52, 57], Bb5: [46, 53, 58], B5: [47, 54, 59], C5: [48, 55, 60], Cd5: [49, 56, 61], D5: [50, 57, 62], E: [40, 47, 52, 56, 59], G: [43, 50, 55, 59, 62], A: [45, 52, 57, 61, 64], C: [48, 52, 55, 60, 64], D: [50, 57, 62, 66], F: [41, 48, 53, 57, 60], B: [47, 54, 59, 63], Am: [45, 52, 57, 60, 64], D6: [50, 59, 62], G6: [43, 52, 55], A6: [45, 54, 57] };
// un événement : [début, durée, accord ou note, 'x' étouffé]
const jeu = (d, l, q, x) => ({ d, l, n: typeof q === 'number' ? [q] : A[q], x: x === 'x' }), doubles = (l) => l.map((e) => jeu(...e));
const tient = (accords, patron) => accords.flatMap((a, m) => patron.map(([d, l, x]) => jeu(m * 16 + d, l, a, x)));

const MORCEAUX = {
  // Décollage : la mineur, médium. Couplets à la paume, refrain ouvert.
  decollage: { bpm: 122, ton: 45, graine: 11, sections: () => {
    const riff = doubles([[0, 3, 'A5'], [3, 1, 45, 'x'], [4, 1, 45, 'x'], [6, 2, 'C5'], [8, 1, 45, 'x'], [9, 1, 45, 'x'], [10, 5, 'G5'], [16, 2, 'A5'], [19, 3, 'D5'], [23, 1, 45, 'x'], [24, 1, 45], [25, 1, 48], [26, 1, 50], [27, 1, 51], [28, 2, 52], [30, 2, 55]]);
    const coup = [[0, 1, 'x'], [2, 1, 'x'], [4, 1, 'x'], [6, 1, 'x'], [8, 1, 'x'], [10, 1, 'x'], [12, 1, 'x']], cpl = [...tient(['A5', 'A5', 'F5', 'G5'], coup), ...doubles([[14, 2, 'D5'], [30, 2, 'C5'], [46, 2, 'F5'], [60, 4, 'E5']])], ref = tient(['A', 'E', 'G', 'D'], [[0, 3], [3, 3], [6, 4], [11, 2], [13, 3]]), ref2 = tient(['A', 'E', 'F', 'G'], [[0, 3], [3, 3], [6, 4], [11, 2], [13, 3]]);
    return [{ g: riff, mes: 2, fois: 1, bat: 'compte' }, { g: riff, mes: 2, fois: 3, bat: 'rock' }, { g: cpl, mes: 4, fois: 2, bat: 'serre' }, { g: ref, mes: 4, fois: 1, bat: 'large' }, { g: ref2, mes: 4, fois: 1, bat: 'large' }, { g: riff, mes: 2, fois: 4, bat: 'rock', solo: [57, 60, 62, 64, 67] }, { g: riff, mes: 2, fois: 2, bat: 'rock' }]; } },
  // Avenue : mi mineur, riff en notes simples qui grimpe jusqu'au demi-ton
  avenue: { bpm: 138, ton: 40, graine: 23, sections: () => {
    const riff = doubles([[0, 1, 40, 'x'], [2, 1, 40, 'x'], [3, 2, 43], [5, 1, 40, 'x'], [6, 2, 45], [8, 1, 40, 'x'], [10, 1, 46], [11, 2, 45], [13, 1, 43], [14, 2, 40], [16, 1, 40, 'x'], [18, 1, 40, 'x'], [19, 2, 43], [21, 1, 40, 'x'], [22, 2, 47], [24, 3, 50], [27, 1, 47], [28, 2, 'C5'], [30, 2, 'B5']]);
    const cpl = [...tient(['E5', 'E5', 'C5', 'A5'], [[0, 1, 'x'], [1, 1, 'x'], [2, 1, 'x'], [4, 1, 'x'], [6, 1, 'x'], [7, 1, 'x'], [8, 1, 'x'], [10, 1, 'x']]), ...doubles([[12, 4, 'G5'], [28, 4, 'D5'], [44, 4, 'D5'], [60, 4, 'B5']])], ref = tient(['C5', 'D5', 'E5', 'G5', 'C5', 'D5', 'B5', 'B5'], [[0, 4], [4, 2], [6, 5], [12, 4]]);
    return [{ g: riff, mes: 2, fois: 4, bat: 'rock' }, { g: cpl, mes: 4, fois: 2, bat: 'serre' }, { g: ref, mes: 8, fois: 1, bat: 'large' }, { g: riff, mes: 2, fois: 2, bat: 'rock' }, { g: cpl, mes: 4, fois: 2, bat: 'rock', solo: [64, 67, 69, 71, 74] }, { g: ref, mes: 8, fois: 1, bat: 'large' }]; } },
  // Plein gaz : boogie en ré, pied au plancher
  pleingaz: { bpm: 154, ton: 50, graine: 37, sections: () => {
    const bg = (a, b) => [0, 4, 8, 12].flatMap((d) => [[d, 2, a], [d + 2, 1, a, 'x'], [d + 3, 1, a, 'x']]).map((e, i) => (Math.floor(i / 3) % 2 ? [e[0], e[1], e[3] ? a : b, e[3]] : e)), m = (l) => l.flatMap(([a, b], k) => bg(a, b).map((e) => jeu(e[0] + k * 16, e[1], e[2], e[3])));
    const D = ['D5', 'D6'], G = ['G5', 'G6'], AA = ['A5', 'A6'], tour = m([D, D, G, D, AA, G]).concat(doubles([[96, 3, 'F5'], [99, 3, 'C5'], [102, 6, 'D5'], [109, 1, 48], [110, 2, 49], [112, 4, 'D5'], [118, 2, 'A5'], [120, 8, 'A5']]));
    const pont = tient(['Bb5', 'C5', 'D5', 'D5', 'Bb5', 'C5', 'A5', 'A5'], [[0, 6], [6, 4], [10, 2], [12, 4]]);
    return [{ g: tour, mes: 8, fois: 2, bat: 'rock' }, { g: pont, mes: 8, fois: 1, bat: 'large' }, { g: tour, mes: 8, fois: 2, bat: 'rock', solo: [62, 65, 67, 69, 72] }, { g: pont, mes: 8, fois: 1, bat: 'large' }]; } },
  // Le Bourdon : fa dièse mineur, triton, toms
  bourdon: { bpm: 132, ton: 42, graine: 53, sections: () => {
    const riff = doubles([[0, 1, 42, 'x'], [1, 1, 42, 'x'], [2, 1, 42, 'x'], [4, 2, 'A5'], [6, 1, 42, 'x'], [7, 1, 42, 'x'], [8, 3, 'C5'], [11, 3, 'B5'], [14, 1, 42, 'x'], [15, 1, 42, 'x'], [16, 1, 42, 'x'], [17, 1, 42, 'x'], [18, 1, 42, 'x'], [20, 4, 'E5'], [24, 2, 'G5'], [26, 6, 'Fd5']]);
    const lourd = tient(['Fd5', 'D5', 'E5', 'Cd5'], [[0, 6], [6, 2], [8, 1, 'x'], [9, 1, 'x'], [10, 1, 'x'], [12, 4]]), mont = tient(['Fd5', 'G5', 'A5', 'B5', 'C5', 'C5', 'Cd5', 'Cd5'], [[0, 1, 'x'], [2, 1, 'x'], [4, 1, 'x'], [6, 2], [8, 1, 'x'], [10, 1, 'x'], [12, 4]]);
    return [{ g: riff, mes: 2, fois: 2, bat: 'toms' }, { g: riff, mes: 2, fois: 4, bat: 'rock' }, { g: lourd, mes: 4, fois: 2, bat: 'lent' }, { g: mont, mes: 8, fois: 1, bat: 'serre' }, { g: riff, mes: 2, fois: 4, bat: 'rock', solo: [66, 69, 71, 72, 73, 76] }, { g: lourd, mes: 4, fois: 1, bat: 'lent' }]; } },
  victoire: { bpm: 104, ton: 50, graine: 71, sections: () => { const v = tient(['D', 'A', 'C', 'G'], [[0, 6], [6, 2], [8, 3], [11, 5]]), w = tient(['D', 'A', 'G', 'A'], [[0, 6], [6, 2], [8, 3], [11, 5]]); return [{ g: v, mes: 4, fois: 1, bat: 'rock', solo: [62, 64, 66, 69, 71] }, { g: w, mes: 4, fois: 1, bat: 'large', solo: [62, 64, 66, 69, 71] }]; } },
};
const RYTHMES = { // [grosse caisse, caisse claire, charley, autre] en doubles
  rock: { gc: [0, 7, 8, 10], cc: [4, 12], ch: 'f' }, serre: { gc: [0, 8, 14], cc: [4, 12], ch: 'f' }, large: { gc: [0, 6, 8, 11], cc: [4, 12], ch: 'o' }, lent: { gc: [0, 6, 10], cc: [8], ch: 'r' }, toms: { gc: [0, 4, 8, 12], cc: [], ch: 't' }, compte: { gc: [], cc: [], ch: 'c' },
};

export function rendre(nom, sr = 44100) {
  const M = MORCEAUX[nom], S = M.sections(), r = hasard(M.graine), dc = 60 / M.bpm / 4, mesures = S.reduce((a, s) => a + s.mes * s.fois, 0), boucle = mesures * 16 * dc, n = Math.floor((boucle + 3) * sr), B = () => new Float32Array(n), gG = B(), gD = B(), so = B(), ba = B(), bt = B(), btL = B(), btR = B(), K = batterie(sr, r);
  const frappe = (k, t, v, bus = bt) => { const b = K[k], o = Math.floor(t * sr); for (let i = 0; i < b.length && o + i < n; i++) if (o + i >= 0) bus[o + i] += b[i] * v; };
  let m0 = 0; const aSolo = [];
  S.forEach((s, si) => {
    for (let f = 0; f < s.fois; f++) { const T0 = (m0 + f * s.mes) * 16 * dc;
      for (const e of s.g) { const t = T0 + e.d * dc, d = e.l * dc * (e.x ? 0.9 : 0.97);
        [[gG, -2.5], [gD, 3]].forEach(([b, c], q) => { const j = (r() - 0.5) * 0.009 + (q ? 0.004 : 0), bas = e.d % 4 !== 2; const notes = bas ? e.n : [...e.n].reverse(); notes.forEach((x, k) => corde(b, sr, x, t + j + k * (e.x ? 0.001 : 0.0045), d, r, { force: (e.x ? 0.75 : 0.95) * (0.88 + 0.2 * r()) * (e.d % 4 === 0 ? 1.06 : 0.94) * (e.n.length > 3 ? 0.72 : 1), etouffe: e.x ? 0.65 : 0, eclat: e.x ? 0.42 : 0.68, cents: c + (r() - 0.5) * 3 })); });
        const g = e.n[0] - 12; corde(ba, sr, Math.max(28, g), t + (r() - 0.5) * 0.004, d, r, { force: 1, eclat: 0.34, etouffe: e.x ? 0.12 : 0 }); }
      if (s.solo) aSolo.push([T0, s.mes, s.solo, f]); }
    const R = RYTHMES[s.bat], nb = s.mes * s.fois;
    for (let m = 0; m < nb; m++) { const T0 = (m0 + m) * 16 * dc, der = m === nb - 1, h = (v) => v * (0.88 + 0.2 * r()), j = () => (r() - 0.5) * 0.006; if (m === 0 && s.bat !== 'compte') frappe('cr', T0, 0.52, si % 2 ? btL : btR); if (s.bat === 'large' && m % 4 === 0 && m) frappe('cr2', T0, 0.42, btR);
      for (const d of R.gc) if (!(der && d > 9)) frappe('gc', T0 + d * dc + j(), h(1)); for (const d of R.cc) if (!(der && d > 9)) frappe('cc' + Math.floor(r() * 3), T0 + d * dc + j(), h(1));
      for (let d = 0; d < 16; d += 2) { if (der && d >= 10 && s.bat !== 'compte') break; const a = d % 4 === 0 ? 1 : 0.62; if (R.ch === 'f') frappe('hf' + Math.floor(r() * 3), T0 + d * dc + j(), h(0.42 * a), btL); else if (R.ch === 'o') { if (d % 4 === 0) frappe('ho', T0 + d * dc + j(), h(0.36), btL); else frappe('hf0', T0 + d * dc, h(0.18), btL); } else if (R.ch === 'r') frappe('ri', T0 + d * dc + j(), h(0.5 * a), btR); else if (R.ch === 'c' && d % 4 === 0) frappe('hf0', T0 + d * dc, 0.4, btL); else if (R.ch === 't') { frappe('t' + (d < 8 ? 2 : 1), T0 + d * dc + j(), h(0.72 * a)); if (d % 4 === 0) frappe('hf1', T0 + d * dc, 0.25, btL); } }
      if (der && s.bat !== 'compte') { const F = [[[10, 'cc0'], [11, 'cc1'], [12, 't0'], [13, 't0'], [14, 't1'], [15, 't2']], [[10, 'cc0'], [12, 'cc1'], [13, 'cc2'], [14, 't1'], [15, 't2']], [[10, 't0'], [11, 't0'], [12, 't1'], [13, 't1'], [14, 't2'], [15, 't2']]][si % 3]; for (const [d, k] of F) frappe(k, T0 + d * dc + j(), h(0.86)); frappe('gc', T0 + 10 * dc, 0.8); frappe('gc', T0 + 14 * dc, 0.8); } }
    m0 += s.mes * s.fois;
  });
  // solo : question, réponse, puis montée. Les phrases restent sur la gamme donnée et retombent sur la tonique.
  for (const [T0, mes, G, f] of aSolo) { const g = [...G, ...G.map((x) => x + 12), G[0] + 24]; let i = 2 + (f % 3); for (let m = 0; m < mes; m++) { const pat = [[[0, 3], [3, 1], [4, 2], [6, 2], [8, 6]], [[0, 1], [1, 1], [2, 2], [4, 1], [5, 1], [6, 2], [8, 2], [10, 5]], [[2, 2], [4, 2], [6, 1], [7, 1], [8, 2], [10, 2], [12, 4]], [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 6]]][(m + f * 2 + (r() < 0.25 ? 1 : 0)) % 4]; pat.forEach(([d, l], k) => { const der = k === pat.length - 1; i = Math.max(0, Math.min(g.length - 1, i + (r() < 0.55 ? (m % 4 < 2 ? 1 : -1) : r() < 0.5 ? -1 : r() < 0.5 ? 2 : -2))); if (der) { let best = i; for (let q = 0; q < g.length; q++) if ((g[q] - G[0]) % 12 === (m % 2 ? 0 : 7) && Math.abs(q - i) < Math.abs(best - i) + 3) best = q; i = best; } const b = der && r() < 0.5 ? 2 : l >= 2 && r() < 0.22 ? 1 : 0; corde(so, sr, g[i] - b, T0 + (m * 16 + d) * dc + (r() - 0.4) * 0.012, l * dc * 0.98, r, { force: 0.95, eclat: 0.8, tire: b, vib: l >= 3 ? 0.32 : 0, glisse: l >= 2 && r() < 0.2 ? 2 : 0 }); }); } }
  ampli(gG, sr, { gain: 7.5, voix: 0 }); ampli(gD, sr, { gain: 6.6, voix: 1, aigu: 0.6 }); ampli(so, sr, { gain: 13, voix: 0.6, aigu: 1 });
  filtre(ba, new Biquad('ph', sr, 38, 0.7), new Biquad('cloche', sr, 95, 0.9, 3)); for (let i = 0; i < n; i++) ba[i] = Math.tanh(ba[i] * 2.6); filtre(ba, new Biquad('pb', sr, 1500, 0.7), new Biquad('cloche', sr, 750, 1, 3), new Biquad('cloche', sr, 240, 0.9, -2));
  const env = B(); for (let i = 0; i < n; i++) env[i] = bt[i] * 0.75 + (btL[i] + btR[i]) * 0.16 + (gG[i] + gD[i]) * 0.1; const pL = piece(env, sr, 0.72, 0.4, 0), pR = piece(env, sr, 0.72, 0.4, 23), ret = Math.floor(3 * dc * sr), sR = B(); for (let i = ret; i < n; i++) sR[i] = so[i - ret] * 0.32 + sR[i - ret] * 0.34;
  const L = B(), D = B(); let e = 0;
  for (let i = 0; i < n; i++) { let l = bt[i] * 0.8 + btL[i] * 0.95 + btR[i] * 0.4 + ba[i] * 0.4 + gG[i] * 0.46 + gD[i] * 0.07 + so[i] * 0.42 + sR[i] * 0.5 + pL[i] * 0.55, d = bt[i] * 0.8 + btR[i] * 0.95 + btL[i] * 0.4 + ba[i] * 0.4 + gD[i] * 0.46 + gG[i] * 0.07 + so[i] * 0.42 + sR[Math.max(0, i - 500)] * 0.5 + pR[i] * 0.55; const c = Math.max(Math.abs(l), Math.abs(d)); e += (c - e) * (c > e ? 0.012 : 0.00025); const g = e > 0.42 ? (0.42 / e) ** 0.45 : 1; L[i] = Math.tanh(l * g * 1.25); D[i] = Math.tanh(d * g * 1.25); }
  // la queue se replie sur le début : la boucle ne s'entend pas
  const N = Math.floor(boucle * sr), oL = L.slice(0, N), oD = D.slice(0, N); for (let i = N; i < n; i++) { oL[i - N] += L[i]; oD[i - N] += D[i]; } let cr = 0; for (let i = 0; i < N; i++) cr = Math.max(cr, Math.abs(oL[i]), Math.abs(oD[i])); for (let i = 0; i < N; i++) { oL[i] *= 0.95 / cr; oD[i] *= 0.95 / cr; } return { G: oL, D: oD, duree: N / sr };
}
export const LISTE = Object.keys(MORCEAUX);
/** Le Larsen : une corde tenue que l'ampli relance jusqu'au sifflement. */
export function larsen(sr = 44100) { const r = hasard(5), n = Math.floor(2.4 * sr), b = new Float32Array(n); for (const [m, c] of [[40, 0], [47, 4], [52, -4]]) corde(b, sr, m, 0, 1.7, r, { force: 1.2, eclat: 0.9, vib: 0.5, cents: c }); let p1 = 0, p2 = 0; for (let i = 0; i < n; i++) { const t = i / sr, e = Math.min(1, t / 0.28) * Math.max(0, 1 - t / 2.2), v = 1 + 0.006 * Math.sin(TAU * 6 * t); p1 += (TAU * 1318.5 * v) / sr; p2 += (TAU * 659.3 * v) / sr; b[i] += (Math.sin(p1) * 0.12 * e + Math.sin(p2) * 0.09 * e) * 1; } ampli(b, sr, { gain: 15, voix: 0.7, aigu: 2 }); for (let i = 0; i < n; i++) { const t = i / sr; b[i] *= Math.min(1, t / 0.004) * Math.max(0, 1 - t / 2.35) ** 0.8 * 0.42; } return b; }

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data }) => { if (data.larsen) { const b = larsen(data.sr); self.postMessage({ larsen: b }, [b.buffer]); return; } const m = rendre(data.nom, data.sr); self.postMessage({ nom: data.nom, ...m }, [m.G.buffer, m.D.buffer]); };
