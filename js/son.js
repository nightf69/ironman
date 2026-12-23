// Tout le son du jeu : effets fabriqués à la volée, réacteurs en continu, et la musique calculée à part dans deux Workers.
const TITRES = { decollage: 'Contre-ut', avenue: 'Onzième avenue', pleingaz: 'Plein gaz', bourdon: 'Le glas', victoire: 'Rappel' };
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Son {
  constructor() { this.pistes = {}; this.voulu = null; this.vMus = 0.8; this.vFx = 0.9; this.muet = false; this.duckN = 0; this.dernier = {}; this.src = null; this.nom = null; }
  static titre(n) { return TITRES[n] ?? ''; }
  /** Compose les morceaux dès l'ouverture de la page. Le premier est celui de l'écran titre. */
  composer(leger) {
    if (this.compo) return; this.compo = true; const sr = leger ? 32000 : 44100, files = [['decollage', 'pleingaz', 'victoire'], ['larsen', 'avenue', 'bourdon']];
    const recoit = ({ data }) => { if (data.larsen) this.riff = { G: data.larsen, sr }; else { this.pistes[data.nom] = { ...data, sr }; if (this.voulu === data.nom) this.jouer(data.nom); this.surPiste?.(data.nom); } };
    const lance = (w, f) => { w.onmessage = recoit; for (const n of f) w.postMessage(n === 'larsen' ? { larsen: 1, sr } : { nom: n, sr }); }, url = new URL('./musique.js', import.meta.url);
    const secours = async (f) => { try { const t = await (await fetch(url)).text(), w = new Worker(URL.createObjectURL(new Blob([t], { type: 'text/javascript' })), { type: 'module' }); w.onerror = () => {}; lance(w, f); } catch { /* sans Worker, le jeu reste sans musique */ } };
    for (const f of files) { try { const w = new Worker(url, { type: 'module' }); w.onerror = (e) => { e.preventDefault?.(); if (!w.fini) { w.fini = true; secours(f); } }; lance(w, f); } catch { secours(f); } }
  }
  /** À appeler depuis un clic. */
  ouvrir() {
    if (this.c) { this.c.resume?.().catch?.(() => {}); return; } const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; const c = this.c = new C({ latencyHint: 'interactive' });
    const g = (v, d) => { const n = c.createGain(); n.gain.value = v; n.connect(d); return n; }; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.16; lim.connect(c.destination);
    this.tout = g(this.muet ? 0 : 0.9, lim); this.fx = g(this.vFx, this.tout); this.mus = g(this.vMus * 0.62, this.tout); this.an = c.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = 0; this.mus.connect(this.an); this.buf = new Float32Array(512);
    const n = c.sampleRate * 2, b = this.bruit = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // la ville renvoie le son : une réverbération courte calculée
    const L = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); let lp = 0; for (let i = 0; i < L; i++) { const t = i / c.sampleRate; lp += (Math.random() * 2 - 1 - lp) * (0.12 + 0.6 * Math.exp(-t * 3)); x[i] = lp * Math.exp(-t * 2.9) * (t < 0.03 ? t / 0.03 : 1) + (Math.random() < 0.0012 * Math.exp(-t * 5) ? (Math.random() - 0.5) * 1.2 : 0); } } this.rv = c.createConvolver(); this.rv.buffer = ir; this.rv.connect(g(0.5, this.fx));
    // réacteurs et vent
    const boucle = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = Math.random(); const fi = c.createBiquadFilter(); fi.type = type; fi.frequency.value = f; fi.Q.value = q; const a = g(0, this.fx); s.connect(fi); fi.connect(a); s.start(); return { f: fi.frequency, g: a.gain }; };
    this.jet = boucle('bandpass', 420, 0.8); this.siffle = boucle('bandpass', 2400, 5); this.vent = boucle('lowpass', 500, 0.6); const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(); o.type = o2.type = 'sawtooth'; o.frequency.value = 55; o2.frequency.value = 55.7; lp.type = 'lowpass'; lp.frequency.value = 240; this.basse = { f: o.frequency, f2: o2.frequency, g: g(0, this.fx).gain, lp: lp.frequency }; const gb = c.createGain(); gb.gain.value = 0; gb.connect(this.fx); this.basse.g = gb.gain; o.connect(lp); o2.connect(lp); lp.connect(gb); o.start(); o2.start();
    if (this.voulu) this.jouer(this.voulu);
  }
  // ── briques ──
  _sortie(v, pan, rev) { const c = this.c, g = c.createGain(); g.gain.value = v; let s = g; if (pan && c.createStereoPanner) { s = c.createStereoPanner(); s.pan.value = borne(pan, -1, 1); g.connect(s); } s.connect(this.fx); if (rev) { const r = c.createGain(); r.gain.value = rev; s.connect(r); r.connect(this.rv); } return g; }
  /** Souffle filtré : f0 vers f1 en d secondes. */
  s(d, f0, f1, v, { q = 1, type = 'bandpass', att = 0.002, t = 0, rev = 0, pan = 0 } = {}) { const c = this.c, T = c.currentTime + t, n = c.createBufferSource(), f = c.createBiquadFilter(), g = this._sortie(0, pan, rev); n.buffer = this.bruit; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, T); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + d); g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + att); g.gain.exponentialRampToValueAtTime(0.0001, T + d); n.connect(f); f.connect(g); n.start(T, Math.random() * 1.8); n.stop(T + d + 0.05); }
  /** Note : f0 vers f1. */
  o(d, f0, f1, v, { type = 'sine', att = 0.002, t = 0, rev = 0, pan = 0, fm = 0, fmf = 0 } = {}) { const c = this.c, T = c.currentTime + t, n = c.createOscillator(), g = this._sortie(0, pan, rev); n.type = type; n.frequency.setValueAtTime(f0, T); n.frequency.exponentialRampToValueAtTime(Math.max(10, f1), T + d); g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + att); g.gain.exponentialRampToValueAtTime(0.0001, T + d); if (fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = fmf; mg.gain.value = fm; m.connect(mg); mg.connect(n.frequency); m.start(T); m.stop(T + d); } n.connect(g); n.start(T); n.stop(T + d + 0.05); }
  ok(k, ms) { if (!this.c || this.c.state !== 'running') return false; const t = performance.now(); if (t - (this.dernier[k] ?? 0) < ms) return false; this.dernier[k] = t; return true; }
  // ── armure ──
  decollage() { if (!this.ok('dec', 200)) return; this.s(1.1, 260, 1500, 0.55, { q: 0.7, att: 0.03, rev: 0.3 }); this.o(0.8, 46, 92, 0.55, { type: 'triangle' }); this.s(0.12, 3000, 900, 0.3); }
  atterrit(k = 0.5) { if (!this.ok('att', 150)) return; this.o(0.4, 120, 34, 0.9 * k + 0.2, {}); this.s(0.22, 1400, 200, 0.6 * k + 0.1, { type: 'lowpass', rev: 0.4 }); for (let i = 0; i < 3; i++) this.o(0.18, 700 + i * 410, 640 + i * 400, 0.06, { type: 'square', t: 0.02 * i }); }
  pas() { if (!this.ok('pas', 90)) return; this.o(0.09, 150, 60, 0.22); this.s(0.06, 2600, 900, 0.12); this.o(0.05, 1150 + Math.random() * 200, 900, 0.025, { type: 'square' }); }
  turbo() { if (!this.ok('tur', 250)) return; this.s(0.7, 500, 3800, 0.6, { q: 0.8, att: 0.02, rev: 0.4 }); this.o(0.5, 70, 190, 0.45, { type: 'sawtooth' }); this.o(0.25, 190, 40, 0.7); }
  frein() { if (!this.ok('fre', 250)) return; this.s(0.5, 2600, 420, 0.32, { q: 0.9 }); }
  choc() { if (!this.ok('cho', 120)) return; this.o(0.3, 170, 45, 0.8); this.s(0.3, 3200, 500, 0.5, { rev: 0.3 }); this.o(0.35, 523, 510, 0.12, { type: 'square', fm: 220, fmf: 371 }); }
  esquive() { if (!this.ok('esq', 120)) return; this.s(0.38, 700, 3400, 0.5, { q: 1.3, att: 0.05 }); }
  bouclier(on) { if (!this.ok('bou' + on, 120)) return; for (const [k, f] of [220, 330, 440, 660].entries()) this.o(on ? 0.7 : 0.35, on ? f * 0.5 : f, on ? f : f * 0.45, 0.11, { type: 'triangle', t: k * 0.025, rev: 0.3 }); }
  pare() { if (!this.ok('par', 50)) return; const f = [660, 880, 990][Math.floor(Math.random() * 3)]; this.o(0.45, f, f, 0.2, { rev: 0.4 }); this.o(0.2, f * 2.76, f * 2.76, 0.09); this.s(0.08, 4000, 1500, 0.2); }
  touche(d) { if (!this.ok('tou', 70)) return; this.o(0.22, 210, 60, 0.6); this.s(0.16, 2400, 500, 0.45); this.o(0.14, 1480, 760, 0.07, { type: 'square', t: 0.03 }); if (d > 13) this.o(0.4, 70, 38, 0.8); }
  moteur(p, v) { if (!this.c) return; const t = this.c.currentTime, k = 0.09, vv = borne(v / 90); this.jet.g.setTargetAtTime(p * 0.2, t, k); this.jet.f.setTargetAtTime(330 + p * 260 + vv * 520, t, k); this.siffle.g.setTargetAtTime(p * p * 0.045 + vv * 0.03, t, k); this.siffle.f.setTargetAtTime(1700 + p * 900 + vv * 1500, t, k); this.vent.g.setTargetAtTime(vv * vv * 0.55, t, k); this.vent.f.setTargetAtTime(240 + vv * 1300, t, k); this.basse.g.setTargetAtTime(p * 0.11, t, k); this.basse.f.setTargetAtTime(44 + p * 14 + vv * 26, t, k); this.basse.f2.setTargetAtTime(44.6 + p * 14.3 + vv * 26.5, t, k); }
  silenceMoteur() { this.moteur(0, 0); }
  // ── armes : les canons sont des diapasons, ils sonnent un la ──
  canon() { if (!this.ok('can', 45)) return; const f = [440, 440, 659.3, 880][Math.floor(Math.random() * 4)]; this.o(0.16, f * 3.2, f, 0.2, { type: 'triangle' }); this.o(0.3, f, f, 0.08, { rev: 0.25 }); this.s(0.06, 5200, 1200, 0.28); this.o(0.07, 190, 70, 0.35); }
  impact(m) { if (!this.ok('imp', 40)) return; if (m < 0.4) { this.o(0.12, 2100, 1900, 0.1, { type: 'square' }); this.s(0.05, 6000, 3000, 0.15); } else { this.s(0.1, 1500, 300, 0.32); this.o(0.09, 330, 120, 0.25); } }
  verrou(n) { if (!this.ok('ver', 40)) return; const f = 440 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17][(n - 1) % 8] / 12); this.o(0.09, f, f, 0.13, { type: 'square' }); }
  missile() { if (!this.ok('mis', 30)) return; this.s(0.8, 900, 2600, 0.36, { q: 0.7, att: 0.015, rev: 0.25, pan: Math.random() - 0.5 }); this.o(0.18, 230, 70, 0.42); }
  vide() { if (!this.ok('vid', 220)) return; this.o(0.05, 240, 200, 0.16, { type: 'square' }); this.o(0.05, 180, 150, 0.16, { type: 'square', t: 0.08 }); }
  larsen() { if (!this.ok('lar', 300)) return; if (this.riff) { const c = this.c; if (!this.rb) { this.rb = c.createBuffer(1, this.riff.G.length, this.riff.sr); this.rb.copyToChannel(this.riff.G, 0); } const n = c.createBufferSource(); n.buffer = this.rb; n.connect(this._sortie(0.85, 0, 0.5)); n.start(); } this.o(0.6, 90, 30, 1); this.s(0.9, 3000, 300, 0.7, { rev: 0.5 }); this.duck(0.35, 1.1); }
  explosion(s = 1, d = 40) { const v = borne(1.25 / (1 + d / 55), 0, 1) * Math.min(1.25, 0.45 + s * 0.3); if (v < 0.03 || !this.ok('exp', 35)) return; const k = borne(1 - d / 220, 0.15, 1); this.o(0.5 + s * 0.12, 130, 26, 0.95 * v); this.s(0.7 + s * 0.25, 2600 * k, 90, 0.95 * v, { type: 'lowpass', q: 0.4, rev: 0.6 }); this.s(0.09, 5000 * k, 1500, 0.5 * v); }
  // ── l'Essaim ──
  loin(D) { return 1 / (1 + D / 38); }
  cri(k = 0.5) { if (!this.ok('cri', 80)) return; const f = 520 - k * 330 + Math.random() * 60; this.o(0.35 + k * 0.7, f * 1.7, f * 0.6, 0.11 + 0.14 * k, { type: 'sawtooth', fm: f * 0.8, fmf: 47 + k * 20, rev: 0.4 }); this.s(0.25 + k * 0.4, 2600, 700, 0.12 + 0.12 * k, { q: 3 }); }
  alerte(D) { if (!this.ok('ale', 130)) return; const v = this.loin(D); this.o(0.32, 760, 1240, 0.1 * v + 0.02, { type: 'sawtooth', fm: 160, fmf: 63 }); }
  crache(D) { if (!this.ok('cra', 55)) return; const v = this.loin(D); this.o(0.18, 980, 260, 0.34 * v, { type: 'triangle', fm: 240, fmf: 90 }); this.s(0.12, 1800, 600, 0.3 * v); }
  eclair(D) { if (!this.ok('ecl', 60)) return; const v = this.loin(D * 0.6); this.s(0.16, 7000, 1800, 0.8 * v, { q: 0.4 }); this.s(0.9, 900, 70, 0.7 * v, { type: 'lowpass', t: 0.03, rev: 0.6 }); }
  /** La cloche du Bourdon : partiels inharmoniques d'une vraie cloche. */
  glas(k = 1) { if (!this.ok('gla', 250)) return; const f = 65.4; for (const [r, a, d] of [[0.5, 0.5, 5], [1, 0.45, 4], [1.19, 0.34, 3.4], [1.5, 0.22, 2.6], [2, 0.3, 2.4], [2.74, 0.16, 1.6], [3, 0.1, 1.4], [4.07, 0.09, 1]]) this.o(d, f * r * 2, f * r * 2 * 0.998, a * k * 0.62, { rev: 0.5, att: 0.004 }); this.s(0.2, 1800, 300, 0.4 * k); }
  // ── interface ──
  clic() { if (!this.ok('cli', 40)) return; this.o(0.05, 660, 520, 0.12, { type: 'square' }); }
  valide() { if (!this.ok('val', 80)) return; [440, 554.4, 659.3].forEach((f, i) => this.o(0.4, f, f, 0.13, { type: 'triangle', t: i * 0.06, rev: 0.3 })); }
  anneau(n = 0) { if (!this.ok('ann', 80)) return; const f = 440 * 2 ** ([0, 4, 7, 12][n % 4] / 12); this.o(0.7, f, f, 0.2, { type: 'triangle', rev: 0.5 }); this.o(0.7, f * 2, f * 2, 0.08, { rev: 0.5 }); }
  ordre() { if (!this.ok('ord', 60)) return; this.o(0.07, 880, 880, 0.09); this.o(0.09, 1318, 1318, 0.09, { t: 0.06 }); }
  // ── musique ──
  jouer(nom) {
    this.voulu = nom; if (!this.c || this.nom === nom) return; const c = this.c, t = c.currentTime, P = this.pistes[nom]; if (!P) { if (nom === 'victoire' || nom === 'bourdon') this.couper(0.8); return; } this.couper(0.5);
    if (!P.b) { P.b = c.createBuffer(2, P.G.length, P.sr); P.b.copyToChannel(P.G, 0); P.b.copyToChannel(P.D, 1); P.G = P.D = null; } const s = c.createBufferSource(), g = c.createGain(); s.buffer = P.b; s.loop = true; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.25); s.connect(g); g.connect(this.mus); s.start(t + 0.05); this.src = { s, g }; this.nom = nom; this.surMusique?.(TITRES[nom]);
  }
  couper(d = 0.5) { if (this.src) { const { s, g } = this.src, t = this.c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, d / 3); s.stop(t + d + 0.1); this.src = null; } this.nom = null; }
  suivante() { const l = ['avenue', 'pleingaz', 'decollage', 'bourdon'].filter((n) => this.pistes[n]); if (!l.length) return null; const n = l[(l.indexOf(this.nom) + 1) % l.length]; this.jouer(n); return TITRES[n]; }
  regle() { if (!this.c) return; const t = this.c.currentTime; this.mus.gain.setTargetAtTime(this.vMus * 0.62 * (this.duckN || 1), t, 0.08); this.fx.gain.setTargetAtTime(this.vFx * (this.duckN ? 0.75 : 1), t, 0.08); this.tout.gain.setTargetAtTime(this.muet ? 0 : 0.9, t, 0.03); }
  /** Baisse la musique quand Octave parle ou quand le micro écoute une phrase. */
  duck(v, d) { clearTimeout(this.tD); this.duckN = v; this.regle(); if (d) this.tD = setTimeout(() => { this.duckN = 0; this.regle(); }, d * 1000); }
  finDuck() { clearTimeout(this.tD); this.duckN = 0; this.regle(); }
  volume(k) { this.vMus = borne(this.vMus + k, 0, 1); this.regle(); return this.vMus; }
  couperTout(on = !this.muet) { this.muet = on; this.regle(); return on; }
  suspendre(on) { if (!this.c) return; if (on) this.silenceMoteur(); }
  /** Niveau de la musique, 0 à 1, pour l'armure et l'interface. */
  niveau() { if (!this.an || !this.src) return this.nv = (this.nv ?? 0) * 0.9; const t = performance.now(); if (t - (this.tn ?? 0) < 12) return this.nv; this.tn = t; this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const x of this.buf) s += x * x; const v = borne(Math.sqrt(s / this.buf.length) * 3.6 / Math.max(0.25, this.vMus)); return this.nv = Math.max(v, (this.nv ?? 0) * 0.86); }
}
