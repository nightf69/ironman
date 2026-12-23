// Du corps filmé aux gestes de vol. Aucune image ici : seulement les points lus par la caméra.
// Repère : +x à la droite du joueur (donc de l'écran qu'il regarde), +y en haut, l'unité S vaut une largeur d'épaules.
/** Points utiles, dans l'ordre d'envoi du téléphone : nez, oreilles, épaules, coudes, poignets, index, hanches. */
export const UTILES = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24];
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), zone = (x, mort, plein) => Math.sign(x) * borne((Math.abs(x) - mort) / (plein - mort), 0, 1), doux = (x, a, b) => { const k = borne((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, DEG = 180 / Math.PI;

/** Filtre « One Euro » : lisse à l'arrêt, suit sans retard quand ça va vite. */
class Euro {
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.v = 0; }
  f(x, dt) { if (this.x === null) return (this.x = x); const a = (c) => { const r = 6.283 * c * dt; return r / (r + 1); }; this.v += ((x - this.x) / dt - this.v) * a(1.2); this.x += (x - this.x) * a(this.min + this.beta * Math.abs(this.v)); return this.x; }
}

/** Ce que tout pilote à distance fournit au jeu : le corps filmé comme le téléphone tenu en main. */
export class Pilote {
  constructor() { this.vide(); }
  vide() { Object.assign(this, { vu: false, gaz: 0, vire: 0, monte: 0, rapide: false, tir: false, missile: false, garde: false, dx: 0, dy: 0, geste: '', ev: {}, tMaj: -9999 }); }
  /** Un geste bref (esquive, Larsen, réparation) attend ici que le jeu le lise. */
  prendre() { const e = this.ev; this.ev = {}; return e; }
  get frais() { return performance.now() - this.tMaj < 700; }
}

export class Corps extends Pilote {
  vide() { super.vide(); Object.assign(this, { F: {}, t: 0, presence: 0, S: 0, cadre: 'personne', y0: null, x0: null, a0: 0, hist: [], T: {}, brasT: 0, tEsq: -9, tLar: -9, tRep: -9, carte: { n: 0, k: 0 }, lm: null, asp: 1, mesure: {} }); }
  absent(dt) { this.presence = Math.max(0, this.presence - dt * 4); if (this.presence > 0) return; this.vu = false; this.cadre = 'personne'; this.gaz = this.vire = this.monte = 0; this.rapide = this.tir = this.missile = this.garde = false; this.brasT = 0; this.geste = ''; this.hist = []; this.T = {}; }
  /** Vrai quand la condition tient depuis « on » secondes ; faux quand elle manque depuis « off » secondes. */
  tient(nom, ok, dt, on, off) { const m = (this.T[nom] ??= { v: false, t: 0 }); m.t = ok === m.v ? 0 : m.t + dt; if (m.t >= (m.v ? off : on)) { m.v = ok; m.t = 0; } return m.v; }

  /** wl : points 3D en mètres ; lm : points dans l'image (0..1) ; asp : largeur / hauteur ; t : secondes. */
  lire(wl, lm, asp, t) {
    const dt = borne(t - this.t, 0.008, 0.12); this.t = t; this.tMaj = performance.now(); this.lm = lm; this.asp = asp; const vis = (i) => lm[i].visibility ?? 1;
    if (!lm || !wl || Math.min(vis(11), vis(12)) < 0.4) { this.absent(dt); return; } this.presence = Math.min(1, this.presence + dt * 5);
    const I = (i) => { const f = (this.F[i] ??= [new Euro(2.4, 9), new Euro(2.4, 9)]); return { x: f[0].f(-lm[i].x * asp, dt), y: f[1].f(-lm[i].y, dt) }; };
    const eG = I(11), eD = I(12), hG = I(23), hD = I(24), nez = I(0), ms = { x: (eG.x + eD.x) / 2, y: (eG.y + eD.y) / 2 }, hanches = Math.min(vis(23), vis(24)) > 0.45; let mh = { x: (hG.x + hD.x) / 2, y: (hG.y + hD.y) / 2 };
    const lar = Math.hypot(eG.x - eD.x, eG.y - eD.y), ech = Math.max(lar, hanches ? Math.hypot(ms.x - mh.x, ms.y - mh.y) * 0.68 : 0); this.S = this.S ? this.S + (ech - this.S) * (1 - Math.exp(-dt * (ech > this.S ? 2.5 : 0.5))) : ech; const S = this.S; if (!hanches) mh = { x: ms.x - (nez.x - ms.x) * 1.9, y: ms.y - S * 1.47 };
    this.cadre = -nez.y < 0.02 ? 'tete' : S > 0.34 ? 'pres' : S < 0.065 ? 'loin' : !hanches && -mh.y > 0.97 ? 'hanches' : 'bon'; this.vu = this.presence > 0.3;

    // ── les bras ──
    const B = {}; for (const [s, g, e, c, p] of [['G', -1, 11, 13, 15], ['D', 1, 12, 14, 16]]) {
      const E = s === 'G' ? eG : eD, C = I(c), P = I(p), qe = { x: (C.x - E.x) / S, y: (C.y - E.y) / S }, q = { x: (P.x - E.x) / S, y: (P.y - E.y) / S }; let th = Math.atan2(q.x * g, -q.y) * DEG; if (th < -60 && q.y > 0) th += 360;
      const L = Math.hypot(q.x, q.y), droit = Math.hypot(q.x - 1.9 * qe.x, q.y - 1.9 * qe.y), av = -(wl[p].z - wl[e].z), vu = Math.min(vis(c), vis(p));
      B[s] = { q, qe, th, L, droit, av, vu, P };
    }
    // main tendue vers l'écran : à l'image le bras est tout court, coude et poignet à hauteur d'épaule. Si l'autre bras est loin du visage, ce n'est pas une garde : on accepte un coude plus bas
    // les deux bras courts à la fois : missiles si les coudes sont hauts et ouverts, garde s'ils sont bas et pliés. pli mesure les deux ensemble (missiles sous 1,5, garde au-dessus de 1,8 sur les séances filmées)
    const pli = (B.G.droit + B.D.droit - B.G.qe.y - B.D.qe.y) / 2, lance = B.G.L < 1 && B.D.L < 1 && B.G.av > 0.15 && B.D.av > 0.15 && Math.hypot(B.G.P.x - B.D.P.x, B.G.P.y - B.D.P.y) > S && pli < (this.missile ? 1.72 : 1.62);
    for (const [s, o] of [['G', 'D'], ['D', 'G']]) { const b = B[s], seul = B[o].L > 1.05, bas = seul || lance || b.droit < 0.85 ? -0.64 : -0.47; b.pointe = this.tient('p' + s, b.vu > 0.12 && b.L < 1 + borne((b.av - 0.16) * 1.8, 0, 0.25) && b.qe.y > bas && b.qe.y < 0.55 && b.droit < (seul || lance ? 1.15 : 1.05) && b.av > 0.1, dt, 0.07, 0.12); b.aile = b.vu > 0.25 && !b.pointe && b.L > 0.8 ? doux(b.th, 24, 50) * doux(b.L, 1.1, 1.3) : 0; }
    const { G, D } = B, deux = G.pointe && D.pointe, une = G.pointe !== D.pointe, main = G.pointe ? G : D;

    // ── bouclier : poings près du visage, coudes bas ──
    const pres = (b) => Math.abs(b.P.x - nez.x) < S * 0.82 && b.P.y - nez.y < S * 0.55 && b.P.y - nez.y > -S * 0.92 && b.L < 1 && b.qe.y < -0.3 && !b.pointe; this.garde = this.tient('garde', !lance && pres(G) && pres(D), dt, 0.09, 0.14);

    // ── armes ──
    const lev = G.th > 146 && D.th > 146 && G.th < 230 && D.th < 230 && Math.min(G.L, D.L) > 0.9; this.missile = this.tient('mis', deux && !this.garde, dt, 0.1, 0.1); this.tir = !this.missile && !this.garde && une; this.dx = this.tir ? borne(main.q.x / 0.8, -1, 1) : 0; this.dy = this.tir ? borne(main.q.y / 0.8, -1, 1) : 0;

    // ── vol : bras écartés pour avancer, plus haut pour monter, genoux pliés pour descendre, buste penché pour tourner ──
    const ailes = Math.min(G.aile, D.aile) > 0.12, but = lev || this.garde || this.missile ? 0 : ailes ? (G.aile + D.aile) / 2 : this.tir ? (G.pointe ? D.aile : G.aile) * 0.85 : 0; this.gaz += (but - this.gaz) * (1 - Math.exp(-dt * (but > this.gaz ? 9 : 7))); if (this.gaz < 0.03) this.gaz = 0;
    this.rapide = this.tient('rap', ailes && !lev && Math.min(G.th, D.th) > (this.rapide ? 50 : 60), dt, 0.12, 0.12);
    if (this.y0 === null) this.y0 = ms.y; const bas = (this.y0 - ms.y) / S; this.y0 += (ms.y - this.y0) * (1 - Math.exp(-dt / (bas < 0.2 ? 1.2 : 14)));
    const haut = lev ? 1 : ailes ? borne(((G.th + D.th) / 2 - 112) / 32, 0, 1) : 0; this.monte = haut || -borne((bas - 0.34) / 0.35, 0, 1);
    const inc = Math.atan2(ms.x - mh.x, ms.y - mh.y) * DEG; if (Math.abs(inc - this.a0) < 5) this.a0 += (borne(inc, -8, 8) - this.a0) * (1 - Math.exp(-dt / 10)); const tan = ailes ? Math.atan2(G.P.y - D.P.y, Math.abs(D.P.x - G.P.x)) * DEG : 0, v = borne(zone(inc - this.a0, 4.5, 15) + zone(tan, 7, 28) * 0.8, -1, 1); this.vire += (v - this.vire) * (1 - Math.exp(-dt * 11));

    // ── gestes brefs ──
    const h = this.hist, ec = Math.hypot(G.P.x - D.P.x, G.P.y - D.P.y) / S; h.push({ t, x: mh.x, ec }); while (h.length && t - h[0].t > 0.5) h.shift(); const vieux = h.find((o) => t - o.t < 0.27);
    this.x0 = this.x0 === null ? mh.x : this.x0 + (mh.x - this.x0) * (1 - Math.exp(-dt / 2.5)); const loin = (mh.x - this.x0) / S; // s'écarter de sa place est une esquive, y revenir n'en est pas une
    if (hanches && vieux && t - vieux.t > 0.12 && t - this.tEsq > 0.9) { const d = (mh.x - vieux.x) / S; if (Math.abs(d) > 0.58 && loin * Math.sign(d) > 0.4) { this.tEsq = t; this.ev.esquive = Math.sign(d); } }
    const ym = (G.q.y + D.q.y) / 2; if (ec < 0.9 && G.L < 0.95 && D.L < 0.95 && ym < 0.3 && ym > -1.25 && G.qe.y < -0.15 && D.qe.y < -0.15 && !this.garde && t - this.tLar > 0.9 && h.some((o) => o.ec > 1.4)) { this.tLar = t; this.ev.larsen = true; }
    const coeur = (b, o) => Math.abs(b.P.x - ms.x) < S * 0.42 && b.P.y < ms.y - S * 0.12 && b.P.y > ms.y - S * 0.95 && b.vu > 0.3 && o.th < 32 && o.L > 0.92; if (this.tient('coeur', coeur(G, D) || coeur(D, G), dt, 0.9, 0.2)) { if (t - this.tRep > 3) { this.tRep = t; this.ev.repare = true; } }
    if (lev) { this.brasT += dt; if (this.brasT > 0.5 && !this.leve) { this.leve = true; this.ev.bras = true; } } else { this.brasT = 0; this.leve = false; }

    // ── choisir une carte : bras gauche, les deux bras, bras droit ──
    const tendu = (b) => b.th > 58 && b.th < 135 && b.L > 1.1, pend = (b) => b.th < 42, n = lev ? 2 : tendu(G) && pend(D) ? 1 : tendu(D) && pend(G) ? 3 : 0, k = this.carte; if (n && n === k.n) k.k = Math.min(1, k.k + dt / 1); else { k.n = n; k.k = 0; }
    this.geste = this.garde ? 'Bouclier' : this.missile ? 'Missiles' : this.tir ? (this.gaz > 0.3 ? 'Canon en vol' : 'Canon') : lev || this.monte > 0.5 ? 'Monte' : this.monte < -0.3 ? 'Descend' : this.rapide ? 'Plein gaz' : this.gaz > 0.2 ? 'En avant' : Math.abs(this.vire) > 0.3 ? 'Virage' : 'Sur place';
    this.mesure = { pli, G, D, S, inc: inc - this.a0, tan, bas, ec, lev };
  }
}

/** Téléphone tenu en main : l'inclinaison pilote, les boutons font le reste. Les compteurs évitent de perdre un appui. */
export const BITS = { tir: 1, missile: 2, garde: 4, haut: 8, bas: 16, gaz: 32 };
export class Manche extends Pilote {
  direct = true;
  vide() { super.vide(); this.n = null; }
  lire(a) {
    this.tMaj = performance.now(); this.vu = true; const b = a[5], on = (k) => !!(b & BITS[k]); this.vire = zone(a[3], 5, 32); const av = zone(a[4], 6, 24); this.rapide = on('gaz'); this.gaz = this.rapide ? 1 : av; this.monte = (on('haut') ? 1 : 0) - (on('bas') ? 1 : 0); this.tir = on('tir'); this.missile = on('missile'); this.garde = on('garde'); const n = [a[6], a[7], a[8]];
    if (this.n) { if (n[0] !== this.n[0]) this.ev.esquive = a[9] || 1; if (n[1] !== this.n[1]) this.ev.larsen = true; if (n[2] !== this.n[2]) this.ev.repare = true; } this.n = n; this.geste = this.garde ? 'Bouclier' : this.missile ? 'Missiles' : this.tir ? 'Canon' : this.rapide ? 'Plein gaz' : '';
  }
}

/** Traduit l'état du pilote en commandes. Le vol est assisté : les gestes sont moins fins qu'une souris. */
/** La cible qu'un bras tendu désigne : à peu près devant, à n'importe quelle hauteur (un Rampant peut être sous les pieds). */
function visee(J, A, sauf) { const fx = -Math.sin(J.yaw), fz = -Math.cos(J.yaw); let m = null, s = -9; for (const b of A.cibles(J, 250, -9)) { if (b === sauf) continue; const x = b.p.x - J.centre.x, z = b.p.z - J.centre.z, h = Math.hypot(x, z), k = h > 1 ? (x * fx + z * fz) / h : 1; if (k < 0.3 && h > 40) continue; const n = k - b.p.distanceTo(J.centre) / 260 + (J.ville.voit(J.centre, b.p) ? 1 : 0); if (n > s) { s = n; m = b; } } return m; }

export function piloter(C, e, J, A, dt, but) {
  const ev = C.prendre(); if (ev.esquive) { e.esquive = true; e.dr = ev.esquive; } if (ev.larsen) e.larsen = true; if (ev.repare) e.repare = true;
  const c = C.memo ??= { lib: 0, dev: 0, cache: 0, haut: false }; if (!C.vu || !C.frais) { if (c.mienne) { J.cible = null; c.mienne = false; } return; }
  const vire = C.vire, sol = J.mode === 'sol', monte = C.monte > 0.35; e.av += C.gaz > 0.12 || C.gaz < 0 ? C.gaz : 0; if (monte && !c.haut) e.decolle = true; c.haut = monte; if (monte) e.haut = true; if (C.monte < -0.3 && !sol) e.bas = true; if (C.tir) e.tir = true; c.mis = C.missile ? (c.mis ?? 0) + dt : 0; if (c.mis > (C.direct ? 0 : 0.22)) e.missile = true; /* des mains qui se frappent passent par la pose des missiles */ if (C.garde) e.bouclier = true;
  // la main qui tire choisit sa cible ; la pousser sur le côté passe à la suivante
  const arme = C.tir || C.missile; if (arme) {
    c.lib = 0; c.cache = J.cible && !J.ville.voit(J.centre, J.cible.p) ? c.cache + dt : 0; if (c.cache > 0.8) { const b = visee(J, A, J.cible); if (b) { J.cible = b; c.mienne = true; } c.cache = 0; }
    if (!J.cible || J.cible.mort) { const b = visee(J, A); if (b) { J.cible = b; c.mienne = true; } } else if (Math.abs(C.dx) > 0.55) { c.dev += dt; if (c.dev > 0.3) { c.dev = -0.5; const cote = (b) => { const x = b.p.x - J.centre.x, z = b.p.z - J.centre.z; return x * Math.cos(J.yaw) - z * Math.sin(J.yaw); }, l = A.cibles(J, 250, -0.1).filter((b) => b !== J.cible && Math.sign(cote(b)) === Math.sign(C.dx)); if (l[0]) { J.cible = l[0]; c.mienne = true; } } } else c.dev = Math.max(0, c.dev); }
  else if (c.mienne) { c.lib += dt; if (!J.cible || c.lib > 1.5 || (C.rapide && c.lib > 0.35) || Math.abs(vire) > 0.6) { J.cible = null; c.mienne = false; } }
  if (J.cible) e.dr += vire; else e.cx += Math.sign(vire) * Math.abs(vire) ** 1.35 * (sol ? 0.7 : 0.56);
  // en combat l'armure rejoint d'elle-même la hauteur de sa cible, tant que le corps ne demande rien
  if (J.cible && arme && !sol && Math.abs(C.monte) < 0.25) { const dy = J.cible.p.y + 12 - J.centre.y, lim = c.suit ? 8 : 26; c.suit = Math.abs(dy) > lim; if (c.suit && dy > 0) e.haut = true; else if (c.suit && J.p.y - J.ville.appui(J.p.x, J.p.y, J.p.z) > 14) e.bas = true; } else c.suit = false;
  if (C.rapide && !sol) { e.rapide = true; if (!J.cible) e.dr += vire * 0.45; }
  // assiette : le nez se remet à plat tout seul, et se lève devant un immeuble
  if (!J.cible && !sol && !J.auto && !J.ordre) {
    const mur = C.rapide && J.ville.rayon(J.centre, J.avantCam(), 85, 1.5); if (but && C.gaz > 0.2 && !arme && !mur) J.viser(but, dt, 1.7 * (1 - 0.6 * Math.abs(vire)));
    else if (mur) J.pitch = Math.min(1.1, J.pitch + dt * 2.6); else { const p = C.monte > 0 ? C.monte * 0.85 : C.monte < 0 ? C.monte * 0.6 : J.centre.y > 170 && C.rapide ? -0.3 : -0.05; J.pitch += (p - J.pitch) * (1 - Math.exp(-2 * dt)); }
  }
}
