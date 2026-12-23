// Nouvelle-Amsterdam : une île quadrillée, son parc, son pont, ses taxis. Tout est tiré d'une graine, donc identique à chaque partie.
import * as THREE from 'three';
import { V, creeAlea, borne, mele, boite, boule, cyl, plaque, loft, poser, peindre, assembler, matierePeinte, toile } from './outils.js';
import { PLAN as P, STYLES, matiereFacade, matiereSol, matiereEau } from './facades.js';

export const BORD = { x: 612, z: 642 };
export const LIEUX = { atelier: V(0, 35, 168), place: V(132, 0, 84), parc: V(-66, 0, -294), pont: V(820, 30, 42) };
const PARC = [-187, -456, 55, -132];
const AX = P.avenue / 2, SLX = P.px - P.avenue, SLZ = P.pz - P.rue;

// ── collisions : des boîtes alignées sur les axes, rangées dans une grille ──
class Blocs {
  constructor() { this.l = []; this.g = new Map(); this.m = 44; this.vu = 0; }
  ajoute(x0, y0, z0, x1, y1, z1) {
    const b = { x0, y0, z0, x1, y1, z1, vu: 0 }; this.l.push(b); const m = this.m;
    for (let i = Math.floor(x0 / m); i <= Math.floor(x1 / m); i++) for (let k = Math.floor(z0 / m); k <= Math.floor(z1 / m); k++) { const c = i * 4096 + k; (this.g.get(c) ?? this.g.set(c, []).get(c)).push(b); }
    return b;
  }
  autour(x, z, r, f) {
    const m = this.m, n = ++this.vu;
    for (let i = Math.floor((x - r) / m); i <= Math.floor((x + r) / m); i++) for (let k = Math.floor((z - r) / m); k <= Math.floor((z + r) / m); k++) { const l = this.g.get(i * 4096 + k); if (l) for (const b of l) if (b.vu !== n) { b.vu = n; f(b); } }
  }
}

/** Feuillage : la surface est trouée feuille par feuille, on voit les branches sombres dessous. */
function feuillage() {
  const m = matierePeinte({ metalness: 0, side: THREE.DoubleSide }, { bruit: 1 }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    if (vPbr.w > 8.) { float d = length(vViewPosition), loin = smoothstep(60., 220., d); vec3 q = vLoc * 7.4; q += .8 * vec3(n31(vLoc * 2.3), n31(vLoc * 2.3 + 9.), n31(vLoc * 2.3 + 17.)); float f = n31(q) * .7 + n31(q * 2.7) * .3; if (f < mix(.47, .3, loin)) discard; diffuseColor.rgb *= mix(.45 + 1.1 * h31(floor(q * 1.6)), 1., loin) * (.62 + .1 * vLoc.y); }`); };
  m.customProgramCacheKey = () => 'feuillage'; return m;
}

export class Ville {
  constructor(scene, qualite) {
    this.scene = scene; this.q = qualite; this.blocs = new Blocs(); this.t = 0; this.oeil = V(0, 0, 0); this.alea = creeAlea(1909); this.toits = [];
    this.mFac = matiereFacade(qualite); this.lots = new Map(); this.inst = { chateau: [], clim: [], antenne: [], escalier: [], lampe: [], arbre: [], feu: [], edicule: [] };
    this.sol(); this.quartiers(); this.monuments(); this.rives(); this.pont(); this.finirFacades(); this.accessoires(); this.circulation(); this.passants(); this.ecrans();
  }

  // ── collisions ──
  /** Repousse une sphère hors des murs. Renvoie la normale du dernier contact, ou null. */
  repousse(p, r) {
    let n = null;
    this.blocs.autour(p.x, p.z, r + 1, (b) => {
      const cx = borne(p.x, b.x0, b.x1), cy = borne(p.y, b.y0, b.y1), cz = borne(p.z, b.z0, b.z1);
      let dx = p.x - cx, dy = p.y - cy, dz = p.z - cz; const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r * r) return;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); dx /= d; dy /= d; dz /= d; p.x = cx + dx * r; p.y = cy + dy * r; p.z = cz + dz * r; n = V(dx, dy, dz); return; }
      const e = [[p.x - b.x0, -1, 0, 0], [b.x1 - p.x, 1, 0, 0], [p.z - b.z0, 0, 0, -1], [b.z1 - p.z, 0, 0, 1], [b.y1 - p.y, 0, 1, 0]].sort((a, c) => a[0] - c[0])[0];
      p.x += e[1] * (e[0] + r); p.y += e[2] * (e[0] + r); p.z += e[3] * (e[0] + r); n = V(e[1], e[2], e[3]);
    });
    const s = this.niveauSol(p.x, p.z);
    if (p.y < s + r) { p.y = s + r; if (!n || n.y < 0.5) n = V(0, 1, 0); }
    return n;
  }
  /** Hauteur du sol nu : trottoir, chaussée ou eau. */
  niveauSol(x, z) {
    if (Math.abs(x) > BORD.x || Math.abs(z) > BORD.z) return -3;
    if (x > PARC[0] && x < PARC[2] && z > PARC[1] && z < PARC[3]) return 0.16;
    const ax = Math.abs(((x % P.px) + P.px) % P.px - P.px / 2), rz = Math.abs(((z % P.pz) + P.pz) % P.pz - P.pz / 2);
    return ax < AX || rz < P.rue / 2 ? 0 : 0.16;
  }
  /** Sol ou toit sous un point, à partir de sa hauteur. */
  appui(x, y, z, r = 0.25) { let h = this.niveauSol(x, z); this.blocs.autour(x, z, r, (b) => { if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.y1 <= y + 0.8 && b.y1 > h) h = b.y1; }); return h; }
  /** Premier mur sur une demi-droite. Renvoie { d, n } ou null. */
  rayon(o, d, max, marge = 0) {
    let mt = max, mn = null; const m = this.blocs.m;
    const teste = (b) => {
      let t0 = 0, t1 = mt, ax = -1, sg = 0;
      for (let a = 0; a < 3; a++) {
        const oo = a === 0 ? o.x : a === 1 ? o.y : o.z, dd = a === 0 ? d.x : a === 1 ? d.y : d.z;
        const lo = (a === 0 ? b.x0 : a === 1 ? b.y0 : b.z0) - marge, hi = (a === 0 ? b.x1 : a === 1 ? b.y1 : b.z1) + marge;
        if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return; continue; }
        let u = (lo - oo) / dd, v = (hi - oo) / dd, s = -1; if (u > v) { const w = u; u = v; v = w; s = 1; }
        if (u > t0) { t0 = u; ax = a; sg = s; } if (v < t1) t1 = v; if (t0 > t1) return;
      }
      if (ax >= 0 && t0 < mt) { mt = t0; mn = V(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0); }
    };
    const n = ++this.blocs.vu, vus = (i, k) => { const l = this.blocs.g.get(i * 4096 + k); if (l) for (const b of l) if (b.vu !== n) { b.vu = n; teste(b); } };
    let i = Math.floor(o.x / m), k = Math.floor(o.z / m), t = 0; const si = Math.sign(d.x), sk = Math.sign(d.z);
    const di = si ? m / Math.abs(d.x) : Infinity, dk = sk ? m / Math.abs(d.z) : Infinity;
    let ti = si ? (si > 0 ? (i + 1) * m - o.x : o.x - i * m) / Math.abs(d.x) : Infinity, tk = sk ? (sk > 0 ? (k + 1) * m - o.z : o.z - k * m) / Math.abs(d.z) : Infinity;
    for (let c = 0; c < 80; c++) { vus(i, k); if (t > mt) break; if (ti < tk) { t = ti; ti += di; i += si; } else { t = tk; tk += dk; k += sk; } if (t > max) break; }
    if (d.y < 0) { const s = this.niveauSol(o.x, o.z), ts = (s + marge - o.y) / d.y; if (ts >= 0 && ts < mt) { mt = ts; mn = V(0, 1, 0); } }
    return mn ? { d: mt, n: mn } : null;
  }
  /** Le chemin est-il dégagé entre deux points ? */
  voit(a, b) { const d = V().subVectors(b, a), l = d.length(); if (l < 0.01) return true; return !this.rayon(a, d.divideScalar(l), l); }

  // ── sols et eau ──
  sol() {
    const m = matiereSol(PARC);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(BORD.x * 2, BORD.z * 2, 48, 48).rotateX(-Math.PI / 2), m); r.receiveShadow = true; this.scene.add(r);
    const l = [];
    for (let i = -P.cols; i <= P.cols; i++) for (let k = -P.rangs; k <= P.rangs; k++) { if (this.auParc(i, k)) continue; const g = boite(SLX, 0.16, SLZ); g.translate(i * P.px, 0.08, k * P.pz); l.push(g); }
    const g = boite(PARC[2] - PARC[0], 0.16, PARC[3] - PARC[1]); g.translate((PARC[0] + PARC[2]) / 2, 0.08, (PARC[1] + PARC[3]) / 2); l.push(g);
    const d = new THREE.Mesh(assembler(l), m); d.receiveShadow = true; this.scene.add(d);
    const quai = new THREE.Mesh(boite(BORD.x * 2 + 2, 6, BORD.z * 2 + 2).translate(0, -3.3, 0), new THREE.MeshStandardMaterial({ color: 0x4c453e, roughness: 0.95 })); this.scene.add(quai);
    this.eau = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), matiereEau()); this.eau.position.y = -3; this.scene.add(this.eau);
  }
  auParc(i, k) { return (i === -1 || i === 0) && k >= -5 && k <= -2; }

  // ── façades ──
  lot(x, z) { const c = `${Math.floor((x + 1980) / 264)},${Math.floor((z + 1980) / 252)}`; return this.lots.get(c) ?? this.lots.set(c, { p: [], n: [], c: [], f: [], s: [] }).get(c); }
  /** Prisme : contour convexe [[x,z],...] dans le sens où les murs regardent dehors. */
  prisme(poly, y0, y1, style, graine, teinte, rdc = 0, toit = true) {
    const L = this.lot(poly[0][0], poly[0][1]), S = STYLES[style] ?? STYLES[0], h = y1 - y0;
    const point = (x, y, z, nx, ny, nz, u, v, st) => { L.p.push(x, y, z); L.n.push(nx, ny, nz); L.c.push(teinte.r, teinte.g, teinte.b); L.f.push(u, v); L.s.push(graine, st, rdc); };
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length]; let nx = -(bz - az), nz = bx - ax; const w = Math.hypot(nx, nz); if (w < 0.01) continue; nx /= w; nz /= w;
      // u croît le long de (nz, 0, -nx)
      const u1 = Math.max(1, Math.round(w / S.B)) * S.B, sens = (bx - ax) * nz + (bz - az) * -nx > 0, ua = sens ? 0 : u1, ub = sens ? u1 : 0;
      const A = [ax, y0, az, nx, 0, nz, ua, 0, style], B = [bx, y0, bz, nx, 0, nz, ub, 0, style], C = [bx, y1, bz, nx, 0, nz, ub, h, style], D = [ax, y1, az, nx, 0, nz, ua, h, style];
      for (const q of [A, B, C, A, C, D]) point(...q);
    }
    if (toit) for (let i = 1; i < poly.length - 1; i++) for (const q of [poly[0], poly[i], poly[i + 1]]) point(q[0], y1, q[1], 0, 1, 0, q[0], q[1], style);
  }
  rect(x0, z0, x1, z1) { return [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; }
  chanfrein(x0, z0, x1, z1, c) { return [[x0, z1 - c], [x0 + c, z1], [x1 - c, z1], [x1, z1 - c], [x1, z0 + c], [x1 - c, z0], [x0 + c, z0], [x0, z0 + c]]; }
  bloc(x0, z0, x1, z1, y0, y1, style, graine, teinte, { rdc = 0, coin = 0, solide = true } = {}) {
    this.prisme(coin ? this.chanfrein(x0, z0, x1, z1, coin) : this.rect(x0, z0, x1, z1), y0, y1, style, graine, teinte, rdc);
    if (solide) this.blocs.ajoute(x0, Math.min(y0, 0), z0, x1, y1, z1);
  }
  parapet(x0, z0, x1, z1, y, teinte, g, h = 1.1, e = 0.35) {
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + e], [x0, z1 - e, x1, z1], [x0, z0 + e, x0 + e, z1 - e], [x1 - e, z0 + e, x1, z1 - e]]) this.prisme(this.rect(a, b, c, d), y, y + h, 6, g, teinte);
  }
  corniche(x0, z0, x1, z1, y, teinte, g, s = 0.55, h = 0.8) { this.prisme(this.rect(x0 - s, z0 - s, x1 + s, z1 + s), y - h, y, 6, g, teinte); this.prisme(this.rect(x0 - s * 0.5, z0 - s * 0.5, x1 + s * 0.5, z1 + s * 0.5), y - h * 1.7, y - h, 6, g, teinte); }

  quartiers() {
    const A = this.alea, T = (h) => new THREE.Color(h);
    const briques = [0x7a3b2a, 0x8a4a33, 0x6b3427, 0x94603f, 0x7d5a48, 0xa06a4c, 0x59372e].map(T), pierres = [0xb09c80, 0x9c8c76, 0xc0ad90, 0x8d8378, 0xa89272].map(T), verres = [0x2a3238, 0x31383a, 0x20282e, 0x3c3a38].map(T), betons = [0x8f8880, 0x7b7670, 0xa79c8e, 0x5f5b58].map(T);
    for (let i = -P.cols; i <= P.cols; i++) for (let k = -P.rangs; k <= P.rangs; k++) {
      if (this.auParc(i, k)) continue; const cx = i * P.px, cz = k * P.pz;
      if (i === 1 && k === 1) continue; // la place
      if ((i === 0 && k === 2) || (i === 0 && k === 0) || (i === 2 && k === 2) || (i === -2 && k === 1)) continue; // monuments
      const x0 = cx - SLX / 2 + P.trottoirX, x1 = cx + SLX / 2 - P.trottoirX, z0 = cz - SLZ / 2 + P.trottoirZ, z1 = cz + SLZ / 2 - P.trottoirZ;
      // le centre des affaires est au sud du parc, la hauteur retombe vers les quais
      const d1 = Math.hypot((cx - 80) / 300, (cz - 90) / 250), d2 = Math.hypot((cx + 130) / 240, (cz - 480) / 170), force = Math.max(Math.exp(-d1 * d1), 0.8 * Math.exp(-d2 * d2));
      if (force > 0.55 && A.chance(0.24)) { this.tour(cx, cz, x1 - x0, z1 - z0, 110 + 130 * force * A.entre(0.6, 1.1), A, { pierres, verres, betons }); continue; }
      const rangs = A.chance(0.85) ? 2 : 1, zm = cz + A.entre(-3, 3);
      for (let r = 0; r < rangs; r++) {
        let x = x0; const za = rangs === 1 || r === 0 ? z0 : zm, zb = rangs === 1 || r === 1 ? z1 : zm;
        while (x < x1 - 4) {
          let l = force > 0.4 ? A.entre(20, 40) : A.entre(9, 26); if (x1 - (x + l) < 9) l = x1 - x;
          let h = mele(A.entre(13, 27), A.entre(45, 135), Math.pow(force, 1.15) * A.entre(0.45, 1.1)); if (A.chance(0.05)) h *= 1.7;
          this.immeuble(x, za, x + l, zb, h, A, { briques, pierres, verres, betons }, r, rangs); x += l;
        }
      }
    }
  }
  immeuble(x0, z0, x1, z1, h, A, T, r, rangs) {
    const g = A(), l = x1 - x0, p = z1 - z0;
    const st = h < 30 ? (A.chance(0.78) ? 0 : 1) : h < 62 ? A.parmi([0, 1, 1, 2, 4, 5]) : A.parmi([1, 2, 2, 3, 3, 4, 5]);
    const t = (st === 0 ? A.parmi(T.briques) : st === 1 || st === 2 ? A.parmi(T.pierres) : st === 3 ? A.parmi(T.verres) : A.parmi(T.betons)).clone().multiplyScalar(A.entre(0.85, 1.1)), H = STYLES[st].H;
    const n = Math.max(2, Math.round((h - 4.8) / H)); let y = 4.8 + n * H;
    const gradins = st > 0 && st < 3 && n > 11 && l > 15;
    if (!gradins) {
      this.bloc(x0, z0, x1, z1, 0, y, st, g, t, { rdc: 1 });
      if (st < 3) { this.corniche(x0, z0, x1, z1, y, t.clone().multiplyScalar(1.12), g); } this.parapet(x0, z0, x1, z1, y, t, g);
      this.toiture(x0, z0, x1, z1, y, A, st);
      if (st === 0) this.escaliers(x0, z0, x1, z1, y, A, r, rangs);
    } else {
      let a = [x0, z0, x1, z1], bas = 0, reste = n, y0 = 0; const tiers = n > 22 ? 4 : 3;
      for (let k = 0; k < tiers; k++) {
        const e = k === tiers - 1 ? reste : Math.max(2, Math.round(reste * A.entre(0.42, 0.58))); reste -= e; const y1 = y0 + (k === 0 ? 4.8 : 0) + e * H;
        this.bloc(...a, y0, y1, st, g, t, { rdc: k === 0 ? 1 : 0, coin: k === tiers - 1 && st === 2 && l > 22 ? 2.4 : 0 }); this.parapet(...a, y1, t, g, 0.9); if (k === 0 || k === tiers - 1) this.corniche(...a, y1, t.clone().multiplyScalar(1.12), g, 0.4);
        y0 = y1; bas++; if (k < tiers - 1) { const sx = Math.min(5, (a[2] - a[0]) * 0.13), sz = Math.min(4.5, (a[3] - a[1]) * 0.13); a = [a[0] + sx * A.entre(0.5, 1), a[1] + sz * A.entre(0.4, 1), a[2] - sx * A.entre(0.5, 1), a[3] - sz * A.entre(0.4, 1)]; }
        if (reste <= 0) break;
      }
      this.toiture(...a, y0, A, st);
    }
  }
  toiture(x0, z0, x1, z1, y, A, st) {
    const l = x1 - x0, p = z1 - z0; this.toits.push({ x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, l, p });
    if (l > 8 && p > 9) { const w = A.entre(3, 5), d = A.entre(3, 5), x = A.entre(x0 + w / 2 + 1, x1 - w / 2 - 1), z = A.entre(z0 + d / 2 + 1, z1 - d / 2 - 1); this.bloc(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + A.entre(2.6, 3.8), 6, A(), new THREE.Color(0x6e6258)); }
    if (st < 3 && y > 18 && A.chance(0.5) && l > 9) this.inst.chateau.push([A.entre(x0 + 3.2, x1 - 3.2), y, A.entre(z0 + 3.2, z1 - 3.2), A() * 6.28, A.entre(0.85, 1.2)]);
    const n = Math.floor((l * p) / 130); for (let i = 0; i < n; i++) this.inst.clim.push([A.entre(x0 + 2, x1 - 2), y, A.entre(z0 + 2, z1 - 2), A.parmi([0, 1.5708]), A.entre(0.8, 1.7)]);
    if (y > 70 && A.chance(0.5)) this.inst.antenne.push([(x0 + x1) / 2 + A.entre(-2, 2), y, (z0 + z1) / 2 + A.entre(-2, 2), 0, A.entre(0.8, 1.6)]);
  }
  escaliers(x0, z0, x1, z1, y, A, r, rangs) {
    if (!A.chance(0.62) || x1 - x0 < 9) return; const sud = rangs === 1 ? A.chance(0.5) : r === 1, x = A.entre(x0 + 4, x1 - 4), z = sud ? z1 : z0;
    for (let h = 4.8 + 3.3; h < y - 2; h += 3.3) this.inst.escalier.push([x, h - 0.1, z, sud ? 0 : Math.PI, 1]);
  }
  /** Gratte-ciel qui prend tout le pâté de maisons. */
  tour(cx, cz, L, W, h, A, T) {
    const g = A(), st = A.parmi([2, 3, 3, 4, 5]), t = (st === 2 ? A.parmi(T.pierres) : st === 3 ? A.parmi(T.verres) : A.parmi(T.betons)).clone(), H = STYLES[st].H;
    const socle = Math.round(A.entre(3, 6)), y1 = 4.8 + socle * H; this.bloc(cx - L / 2, cz - W / 2, cx + L / 2, cz + W / 2, 0, y1, st === 3 ? 5 : st, g, t, { rdc: 1 }); this.parapet(cx - L / 2, cz - W / 2, cx + L / 2, cz + W / 2, y1, t, g);
    let l = L * A.entre(0.42, 0.6), w = W * A.entre(0.55, 0.78), x = cx + A.entre(-0.14, 0.14) * L, y = y1; const n = Math.round((h - y1) / H), et = st === 2 ? 4 : A.chance(0.5) ? 1 : 2; let fait = 0;
    for (let k = 0; k < et; k++) { const e = k === et - 1 ? n - fait : Math.round(n * (st === 2 ? [0.45, 0.25, 0.18][k] : 0.72)), y2 = y + e * H; this.bloc(x - l / 2, cz - w / 2, x + l / 2, cz + w / 2, y, y2, st, g, t, { coin: st === 2 || g > 0.6 ? 2.8 : 0 }); if (st === 2) this.parapet(x - l / 2 + 2, cz - w / 2 + 2, x + l / 2 - 2, cz + w / 2 - 2, y2, t, g, 1.4); y = y2; fait += e; l *= st === 2 ? 0.76 : 0.7; w *= st === 2 ? 0.78 : 0.8; }
    this.toits.push({ x, y, z: cz, l: l / 0.75, p: w / 0.78 });
    this.inst.antenne.push([x, y, cz, 0, 2.4]); if (st === 2) this.bloc(x - l * 0.35, cz - w * 0.35, x + l * 0.35, cz + w * 0.35, y, y + 9, 2, g, t, { coin: 1.5 });
  }

  monuments() {
    const C = (h) => new THREE.Color(h), lum = this.lumieres = [];
    // L'atelier de Varenne : une ancienne usine de radios, toit plat, grand pavillon acoustique
    { const { x, z } = LIEUX.atelier, b = C(0x7e4430); this.bloc(x - 50, z - 32, x + 50, z + 32, 0, 21.3, 0, 0.31, b, { rdc: 1 }); this.parapet(x - 50, z - 32, x + 50, z + 32, 21.3, b, 0.3, 1);
      this.bloc(x - 26, z - 20, x + 26, z + 20, 21.3, 34.5, 0, 0.31, b); this.corniche(x - 26, z - 20, x + 26, z + 20, 34.5, C(0xb09a7c), 0.3, 0.7, 1); this.bloc(x - 25, z - 19, x - 13, z - 9, 34.5, 39, 6, 0.4, C(0x4a5a5c));
      this.inst.chateau.push([x + 38, 21.3, z - 20, 0.4, 1.25], [x - 39, 21.3, z + 18, 2, 1.1]); LIEUX.atelier.y = 34.5; }
    // Tour Cadence : art déco, gradins, couronne de lames éclairées
    { const t = C(0xc3ad8c), x = 0, z = 0; let l = 98, w = 62, y = 0; const H = 3.7; [[7, 1], [16, 0.72], [22, 0.74], [18, 0.76], [9, 0.72], [5, 0.7]].forEach(([n, k], i) => { if (i) { l *= k; w = Math.max(w * (k + 0.1), l * 0.8); } const y2 = y + n * H + (i ? 0 : 4.8); this.bloc(x - l / 2, z - w / 2, x + l / 2, z + w / 2, y, y2, 2, 0.77, t, { rdc: i ? 0 : 1, coin: i ? Math.min(5, l * 0.1) : 0 }); if (i) for (const s of [-1, 1]) { this.prisme(this.rect(x + s * l / 2 - 0.9, z - 1.4, x + s * l / 2 + 0.9, z + 1.4), y, y2 + 5, 6, 0.2, t); this.prisme(this.rect(x - 1.4, z + s * w / 2 - 0.9, x + 1.4, z + s * w / 2 + 0.9), y, y2 + 5, 6, 0.2, t); } y = y2; });
      for (let i = 0; i < 6; i++) { const r = l * 0.42 * (1 - i / 7), h = 7; this.prisme(this.chanfrein(x - r, z - r, x + r, z + r, r * 0.5), y, y + h, 6, 0.1, C(i % 2 ? 0x8c7a5c : 0xd8c49c)); lum.push([x, y + h - 0.4, z, r * 2.06, 0.7]); y += h; }
      this.blocs.ajoute(x - 5, y - 42, z - 5, x + 5, y, z + 5); this.fleche = y; const g = peindre(cyl(0.15, 1.3, 46, 10), [0xcdb890, 0.3, 0.9]); g.translate(x, y + 23, z); this.extra = [g]; }
    // Tour vrillée, en verre
    { const x = 2 * P.px, z = 2 * P.pz, t = C(0x2c353b), n = 58; this.bloc(x - 45, z - 29, x + 45, z + 29, 0, 4.8 + 3 * 3.9, 5, 0.5, C(0x8a847c), { rdc: 1 }); for (let i = 0; i < n; i++) { const y = 16.5 + i * 3.9, a = i * 0.027, r = 21 * (1 - 0.32 * (i / n) ** 1.6), c = [], N = 12; for (let k = 0; k < N; k++) { const b = -(k / N) * Math.PI * 2 + Math.PI / 4, q = r / Math.max(Math.abs(Math.cos(b)), Math.abs(Math.sin(b))) ** 0.75; c.push([x + Math.cos(b + a) * q, z + Math.sin(b + a) * q]); } this.prisme(c, y, y + 3.9, 3, 0.63, t); } this.blocs.ajoute(x - 20, 0, z - 20, x + 20, 16.5 + n * 3.9, z + 20); this.toits.push({ x, y: 16.5 + n * 3.9, z, l: 26, p: 26 }); }
    // Lame biseautée
    { const x = -2 * P.px, z = P.pz, t = C(0x39424a); this.bloc(x - 49, z - 31, x + 49, z + 31, 0, 4.8 + 4 * 3.7, 4, 0.2, C(0x77716a), { rdc: 1 }); let y = 19.6; for (let i = 0; i < 52; i++) { const k = i > 34 ? (i - 34) / 18 : 0; this.prisme(this.rect(x - 22 + 38 * k, z - 15, x + 22, z + 15), y, y + 3.9, 3, 0.18, t, 0, i >= 34); y += 3.9; } this.blocs.ajoute(x - 22, 0, z - 15, x + 22, 19.6 + 34 * 3.9, z + 15); this.blocs.ajoute(x, 0, z - 15, x + 22, 19.6 + 44 * 3.9, z + 15); }
  }
  rives() {
    const A = this.alea, sol = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 1 }), T = [0x7a4a38, 0x8f7f6c, 0x6a6460, 0x4a5055, 0x94705a].map((h) => new THREE.Color(h));
    for (const [x0, z0, x1, z1, n] of [[1030, -1300, 2300, 1300, 150], [-2300, -1300, -1060, 1300, 150], [-900, -2100, 900, -1180, 90], [-700, 1500, 800, 2300, 60]]) {
      const m = new THREE.Mesh(boite(x1 - x0, 6, z1 - z0).translate((x0 + x1) / 2, -2.6, (z0 + z1) / 2), sol); this.scene.add(m);
      for (let i = 0; i < n; i++) { const l = A.entre(18, 46), p = A.entre(18, 46), prox = A() ** 1.7, x = x0 > 1000 ? x0 + 10 + prox * 700 : x1 < -1000 ? x1 - 60 - prox * 700 : A.entre(x0 + 20, x1 - 60), z = x0 > 1000 || x1 < -1000 ? A.entre(z0, z1 - 50) : z0 > 0 ? z0 + 10 + prox * 500 : z1 - 60 - prox * 500, h = A.chance(0.16) ? A.entre(70, 190) : A.entre(12, 48), st = Math.floor(A() * 6); this.prisme(this.rect(x, z, x + l, z + p), 0, 4.8 + Math.round(h / STYLES[st].H) * STYLES[st].H, st, A(), A.parmi(T), 1); }
    }
  }
  finirFacades() {
    this.ilots = [];
    for (const L of this.lots.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3)); g.setAttribute('aFac', new THREE.Float32BufferAttribute(L.f, 2)); g.setAttribute('aSty', new THREE.Float32BufferAttribute(L.s, 3));
      const m = new THREE.Mesh(g, this.mFac); m.castShadow = m.receiveShadow = true; this.scene.add(m); this.ilots.push(m);
    }
    this.lots = null;
    const l = new THREE.InstancedMesh(boite(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.8) }), this.lumieres.length); this.lumieres.forEach(([x, y, z, w, h], i) => l.setMatrixAt(i, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0), V(w * 0.98, h, w * 0.98)))); this.scene.add(l);
  }
  pont() {
    const acier = [0x5c6f70, 0.6, 0.55], l = [], z = 42, xa = 480, xb = 1060, yT = 26, t1 = 716, t2 = 930;
    const haut = (x) => (x < 612 ? mele(0.2, yT, borne((x - xa) / 132, 0, 1)) : yT);
    for (let x = xa; x < xb; x += 12) { const y = haut(x), y2 = haut(x + 12), g = boite(Math.hypot(12, y2 - y) + 0.1, 1.2, 11.4); l.push(peindre(poser(g, [x + 6, (y + y2) / 2 - 0.6, z], [0, 0, Math.atan2(y2 - y, 12)]), [0x34363a, 0.85, 0.1])); this.blocs.ajoute(x, Math.max(0, y - 2), z - 5.7, x + 12, (y + y2) / 2, z + 5.7); }
    const poutre = (a, b, e, m = acier) => { const d = V().subVectors(b, a), L = d.length(), g = boite(e, e, L); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); l.push(peindre(g, m)); };
    for (const x of [t1, t2]) {
      for (const s of [-1, 1]) { for (const e of [-2.4, 2.4]) poutre(V(x + e, -4, z + s * 8.5), V(x + e * 0.6, 118, z + s * 7), 1.5); for (let y = 6; y < 116; y += 11) { poutre(V(x - 2.3, y, z + s * 8.4), V(x + 2, y + 11, z + s * 8.2), 0.5); poutre(V(x + 2.3, y, z + s * 8.4), V(x - 2, y + 11, z + s * 8.2), 0.5); } }
      for (const y of [20, 62, 92, 117]) poutre(V(x, y, z - 8.4), V(x, y, z + 8.4), 2.2); for (const [a, b] of [[30, 62], [64, 92], [94, 117]]) { poutre(V(x, a, z - 8), V(x, b, z + 8), 0.8); poutre(V(x, a, z + 8), V(x, b, z - 8), 0.8); }
      for (const s of [-1, 1]) this.blocs.ajoute(x - 3, -4, z + s * 8 - 1.5, x + 3, 119, z + s * 8 + 1.5);
      l.push(peindre(poser(boite(16, 8, 30), [x, -2, z]), [0x8a7f70, 0.95, 0]));
    }
    const cable = (x) => { if (x < t1) return mele(yT + 1, 118, ((x - 575) / (t1 - 575)) ** 1.5); if (x > t2) return mele(118, yT + 1, 1 - (1 - (x - t2) / (1050 - t2)) ** 1.5); const k = (x - (t1 + t2) / 2) / ((t2 - t1) / 2); return yT + 6 + (118 - yT - 6) * k * k; };
    for (const s of [-1, 1]) { const pts = []; for (let x = 576; x <= 1050; x += 6) pts.push(V(x, cable(x), z + s * 7)); l.push(peindre(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.42, 6), acier)); for (let x = 582; x < 1046; x += 6) { const y = cable(x), b = haut(x); if (y - b > 1.5) l.push(peindre(poser(cyl(0.09, 0.09, y - b, 4), [x, (y + b) / 2, z + s * 7]), acier)); } for (let x = xa; x < xb; x += 24) l.push(peindre(poser(boite(24, 0.25, 0.25), [x + 12, haut(x + 12) + 1.1, z + s * 5.5]), acier)); }
    const m = new THREE.Mesh(assembler(l.concat(this.extra)), matierePeinte({}, { bruit: 0.6 })); m.castShadow = m.receiveShadow = true; this.scene.add(m);
  }

  // ── objets en série ──
  serie(geo, mat, liste, { teintes = null, ombre = true, portee = 1500 } = {}) {
    // rangés par carrés de 200 m : ce qui est loin ou derrière la caméra n'est pas dessiné
    const G = new Map(); liste.forEach((o, i) => { const c = `${Math.floor(o[0] / 200)},${Math.floor(o[2] / 200)}`; (G.get(c) ?? G.set(c, []).get(c)).push([o, i]); });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0);
    for (const l of G.values()) {
      const m = new THREE.InstancedMesh(geo, mat, l.length), c = V();
      l.forEach(([[x, y, z, a, s], n], i) => { M.compose(V(x, y, z), Q.setFromAxisAngle(Y, a), V(s, s, s)); m.setMatrixAt(i, M); c.x += x / l.length; c.y += y / l.length; c.z += z / l.length; if (teintes) m.setColorAt(i, teintes[n % teintes.length]); });
      m.castShadow = ombre; m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); (this.series ??= []).push({ m, c, portee });
    }
  }
  accessoires() {
    const A = this.alea, mat = matierePeinte({}, { bruit: 0.7 }), I = this.inst; this.mat = mat;
    { const bois = [0x5b3d2a, 0.95, 0], fer = [0x2c2a2a, 0.7, 0.6], l = [peindre(poser(cyl(2, 2.1, 3.6, 16), [0, 5, 0]), bois), peindre(poser(new THREE.ConeGeometry(2.35, 1.5, 16), [0, 7.5, 0]), [0x3d3632, 0.9, 0.1]), peindre(poser(cyl(2.2, 2.2, 0.16, 16), [0, 3.15, 0]), fer)]; for (const y of [3.7, 4.6, 5.6, 6.5]) l.push(peindre(poser(cyl(2.12, 2.12, 0.08, 16, true), [0, y, 0]), fer)); for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) l.push(peindre(poser(boite(0.18, 3.2, 0.18), [x, 1.6, z]), fer)); l.push(peindre(poser(boite(0.09, 4.1, 0.09), [0, 1.6, 1.4], [0, 0, 1.0]), fer), peindre(poser(boite(0.09, 4.1, 0.09), [0, 1.6, -1.4], [0, 0, -1.0]), fer)); this.serie(assembler(l), mat, I.chateau, { portee: 800 }); for (const [x, y, z, , s] of I.chateau) this.blocs.ajoute(x - 1.8 * s, y + 3 * s, z - 1.8 * s, x + 1.8 * s, y + 7.4 * s, z + 1.8 * s); }
    { const g = assembler([peindre(poser(boite(2, 1.2, 1.5), [0, 0.75, 0]), [0x8b8c88, 0.6, 0.5]), peindre(poser(cyl(0.55, 0.55, 0.14, 14), [0.3, 1.42, 0]), [0x222222, 0.6, 0.6]), peindre(poser(boite(0.5, 0.5, 2.6), [-0.8, 0.4, 0]), [0x9b9a94, 0.5, 0.7])]); this.serie(g, mat, I.clim, { ombre: false, portee: 330 }); }
    { const l = [peindre(poser(cyl(0.06, 0.16, 11, 6), [0, 5.5, 0]), [0x777777, 0.5, 0.8]), peindre(poser(cyl(0.22, 0.22, 0.3, 8), [0, 11.1, 0]), [0xff2a18, 0.4, 0, 5, 3])]; for (const y of [5, 7, 8.6]) l.push(peindre(poser(boite(1.7 - y * 0.12, 0.06, 0.06), [0, y, 0], [0, y, 0]), [0x777777, 0.5, 0.8])); this.serie(assembler(l), mat, I.antenne, { ombre: false, portee: 900 }); }
    { const f = [0x1c1b1c, 0.75, 0.5], l = [peindre(poser(boite(5.4, 0.07, 1.05), [0, 0, 0.6]), f)]; for (const y of [0.5, 0.95]) l.push(peindre(poser(boite(5.4, 0.045, 0.045), [0, y, 1.1]), f), peindre(poser(boite(0.045, 0.045, 1.05), [-2.7, y, 0.6]), f), peindre(poser(boite(0.045, 0.045, 1.05), [2.7, y, 0.6]), f)); for (let i = 0; i <= 9; i++) l.push(peindre(poser(boite(0.035, 0.95, 0.035), [-2.7 + i * 0.6, 0.48, 1.1]), f)); for (const e of [-0.28, 0.28]) l.push(peindre(poser(boite(0.07, 4.3, 0.07), [0.2, 1.65, 0.6 + e], [0, 0, 0.7]), f)); for (let i = 0; i < 8; i++) l.push(peindre(poser(boite(0.24, 0.03, 0.55), [1.45 - i * 0.36, 0.2 + i * 0.42, 0.6]), f)); if (this.q.details) this.serie(assembler(l), mat, I.escalier, { portee: 330 }); }
    // arbres d'octobre
    { const bosse = (r, x, y, z, gr, c = 0xffffff) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), k = 0.8 + 0.42 * (Math.sin(v.x * 5 + gr) * Math.sin(v.y * 6 + gr * 2) * Math.cos(v.z * 5 - gr) * 0.5 + 0.5); p.setXYZ(i, v.x * k + x, v.y * k * 0.85 + y, v.z * k + z); } return peindre(g, [c, 1, 0, 0, c === 0xffffff ? 9 : 0], 3.2); };
      const g = assembler([peindre(poser(cyl(0.12, 0.22, 3.4, 6), [0, 1.7, 0]), [0x3a2c22, 1, 0]), bosse(2.0, 0, 4.7, 0, 1), bosse(1.55, 1.2, 4.0, 0.6, 2.4), bosse(1.5, -1.1, 3.9, -0.7, 4.1), bosse(1.35, 0.1, 6.0, -0.3, 5.3), bosse(1.45, 0.1, 4.5, 0, 1, 0x4a4038)]);
      const L = I.arbre; for (let i = -P.cols; i <= P.cols; i++) for (let k = -P.rangs; k <= P.rangs; k++) { if (this.auParc(i, k)) continue; for (const s of [-1, 1]) for (let j = -2; j <= 2; j++) if (A.chance(this.q.arbres)) L.push([i * P.px + s * (SLX / 2 - 1.2), 0.16, k * P.pz + j * 13 + A.entre(-1, 1), A() * 6, A.entre(0.75, 1.15)]); }
      for (let n = 0; n < 330 * this.q.arbres + 60; n++) { const x = A.entre(PARC[0] + 4, PARC[2] - 4), z = A.entre(PARC[1] + 4, PARC[3] - 4), al = Math.min(Math.abs(Math.sin(x * 0.021 + Math.sin(z * 0.017) * 1.4) * 40), Math.abs(Math.sin(z * 0.019 + Math.sin(x * 0.023) * 1.7) * 44)); if (al > 5) L.push([x, 0.16, z, A() * 6, A.entre(1.1, 2.1)]); }
      for (const [dx, dz] of [[-46, -28], [-46, 28], [46, -28], [46, 28], [-46, 0], [46, 0], [-20, 30], [20, 30], [-20, -30], [20, -30]]) L.push([132 + dx, 0.16, 84 + dz, dx, 1.2]);
      this.serie(g, feuillage(), L, { portee: 1000, teintes: [0xc8641c, 0xd99a24, 0xa8381a, 0xb87a1e, 0x7f7d28, 0xd2781e, 0x8c2f1c].map((h) => new THREE.Color(h)) }); }
    // réverbères et feux
    { const f = [0x25282a, 0.6, 0.6], g = assembler([peindre(poser(cyl(0.07, 0.13, 7.6, 7), [0, 3.8, 0]), f), peindre(poser(boite(0.1, 0.1, 2.4), [0, 7.5, 1.1]), f), peindre(poser(boite(0.3, 0.12, 0.8), [0, 7.45, 2.2]), f), peindre(poser(boite(0.24, 0.05, 0.6), [0, 7.37, 2.2]), [0xffc27a, 0.4, 0, 5, 3])]);
      for (let i = -P.cols; i <= P.cols; i++) for (let k = -P.rangs; k <= P.rangs; k++) for (const s of [-1, 1]) for (const j of [-1, 1]) { const x = i * P.px + s * (SLX / 2 - 0.7), z = k * P.pz + j * 21; if (!(x > PARC[0] + 3 && x < PARC[2] - 3 && z > PARC[1] + 3 && z < PARC[3] - 3)) I.lampe.push([x, 0.16, z, s > 0 ? Math.PI / 2 : -Math.PI / 2, 1]); }
      this.serie(g, mat, I.lampe, { ombre: false, portee: 520 }); }
    { const f = [0x25282a, 0.6, 0.6], base = [peindre(poser(cyl(0.09, 0.13, 6, 7), [0, 3, 0]), f), peindre(poser(boite(6.4, 0.12, 0.12), [3.1, 5.9, 0]), f), peindre(poser(boite(0.4, 1.15, 0.35), [5.6, 5.5, 0]), [0xb98a16, 0.6, 0.2])];
      const L = []; for (let i = -P.cols - 1; i <= P.cols; i++) for (let k = -P.rangs - 1; k <= P.rangs; k++) { const x = (i + 0.5) * P.px, z = (k + 0.5) * P.pz; if (x > PARC[0] && x < PARC[2] && z > PARC[1] && z < PARC[3]) continue; if (Math.abs(x) > 560 || Math.abs(z) > 600) continue; L.push([x - AX - 0.8, 0.16, z + P.rue / 2 + 0.9, 0, 1]); }
      this.serie(assembler(base), mat, L, { ombre: false, portee: 420 }); const pt = (y) => poser(cyl(0.13, 0.13, 0.06, 10), [5.6, y, 0.2], [Math.PI / 2, 0, 0]);
      const mr = (c) => new THREE.MeshBasicMaterial({ color: c }); this.feuR = mr(new THREE.Color(4, 0.25, 0.1)); this.feuV = mr(new THREE.Color(0.1, 0.3, 0.2)); this.serie(pt(5.85), this.feuR, L, { ombre: false }); this.serie(pt(5.15), this.feuV, L, { ombre: false }); }
    // la place : kiosque et bouche de métro inventés pour l'endroit
    { const l = [], pierre = [0x9c8f7d, 0.9, 0], cu = [0x3f6f66, 0.6, 0.5]; for (let i = 0; i < 3; i++) l.push(peindre(poser(cyl(9 - i * 1.2, 9 - i * 1.2, 0.35, 32), [132, 0.33 + i * 0.35, 84]), pierre)); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; l.push(peindre(poser(cyl(0.16, 0.2, 5, 8), [132 + Math.cos(a) * 5.4, 3.6, 84 + Math.sin(a) * 5.4]), cu)); } l.push(peindre(poser(loft([{ y: 0, a: 6.6, b: 6.6, e: 2 }, { y: 0.5, a: 6.3, b: 6.3, e: 2 }, { y: 1.4, a: 4, b: 4, e: 2 }, { y: 2.4, a: 1.2, b: 1.2, e: 2 }, { y: 4, a: 0.12, b: 0.12, e: 2 }], { n: 32, lisse: 3 }), [132, 6.1, 84]), cu)); const m = new THREE.Mesh(assembler(l), mat); m.castShadow = m.receiveShadow = true; this.scene.add(m); this.blocs.ajoute(125.5, 0, 77.5, 138.5, 1.2, 90.5); this.blocs.ajoute(126.5, 6, 78.5, 137.5, 8.2, 89.5); }
  }

  // ── voitures ──
  circulation() {
    const vit = [0x0c1216, 0.08, 0.6], noir = [0x101011, 0.8, 0.1], chrome = [0x9a9a9a, 0.25, 0.9], blanc = [0xffffff, 0.28, 0.35], phare = [0xfff0d0, 0.3, 0, 4, 3], stop = [0xff2010, 0.3, 0, 3, 3];
    const profil = (pts, w, m, b = 0.06) => { const g = plaque(pts, w, b); g.rotateY(-Math.PI / 2); return peindre(g, m, 0.5); };
    const roues = (l, e) => [-1, 1].flatMap((s) => e.map((z) => peindre(poser(cyl(0.36, 0.36, 0.26, 12), [s * l, 0.36, z], [0, 0, Math.PI / 2]), noir)).concat(e.map((z) => peindre(poser(cyl(0.2, 0.2, 0.28, 8), [s * l, 0.36, z], [0, 0, Math.PI / 2]), chrome))));
    const feux = (z, w, y) => [-1, 1].flatMap((s) => [peindre(poser(boite(0.4, 0.14, 0.06), [s * w, y, z]), phare), peindre(poser(boite(0.4, 0.14, 0.06), [s * w, y + 0.05, -z]), stop)]);
    const auto = [profil([[-2.3, 0.34], [2.28, 0.34], [2.34, 0.62], [2.2, 0.86], [1.05, 0.98], [-1.9, 1.02], [-2.32, 0.9]], 1.82, blanc, 0.09), profil([[-1.75, 0.98], [1.05, 0.96], [0.35, 1.44], [-1.15, 1.46]], 1.56, vit, 0.05), profil([[-1.1, 1.42], [0.36, 1.42], [0.3, 1.49], [-1.05, 1.5]], 1.44, blanc, 0.03), ...roues(0.82, [1.42, -1.4]), ...feux(2.33, 0.62, 0.68)];
    const enseigne = peindre(poser(boite(0.75, 0.2, 0.26), [0, 1.62, -0.3]), [0xffffff, 0.4, 0, 1.6, 3]);
    const bus = [profil([[-5.6, 0.4], [5.6, 0.4], [5.7, 1.2], [5.6, 3.05], [-5.6, 3.05]], 2.5, blanc, 0.1), profil([[-5.2, 1.45], [5.72, 1.45], [5.68, 2.6], [-5.2, 2.6]], 2.56, vit, 0.02), ...roues(1.1, [3.6, -3.4]), ...feux(5.72, 0.9, 0.85)];
    const camion = [profil([[-3.3, 0.6], [1.5, 0.6], [1.5, 3], [-3.3, 3]], 2.2, blanc, 0.05), profil([[1.5, 0.45], [3.2, 0.45], [3.3, 1.3], [2.8, 2.25], [1.5, 2.3]], 2, blanc, 0.08), profil([[1.95, 1.4], [3.24, 1.36], [2.84, 2.1], [1.95, 2.12]], 2.06, vit, 0.02), ...roues(0.95, [2.3, -2]), ...feux(3.3, 0.7, 0.8)];
    const mat = matierePeinte({ clearcoat: 0.6, clearcoatRoughness: 0.15 }, { bruit: 0.3 }), A = this.alea, C = (h) => new THREE.Color(h);
    const types = [{ g: assembler(auto.concat([enseigne])), l: 4.7, teintes: [C(0xf2a900)] }, { g: assembler(auto), l: 4.7, teintes: [0x1a1c20, 0x8d9094, 0xc9c7c0, 0x5a1712, 0x1d3140, 0x2f3b32, 0x3a3a3d].map(C) }, { g: assembler(bus), l: 11.5, teintes: [C(0xb9c4c4), C(0x2f6f73)] }, { g: assembler(camion), l: 6.7, teintes: [C(0xcfc9bd), C(0x7a5a33), C(0x30505a)] }];
    const tire = () => { const r = A(); return r < 0.42 ? 0 : r < 0.86 ? 1 : r < 0.91 ? 2 : 3; };
    this.voies = []; this.autos = []; const garees = [];
    for (let i = -P.cols - 1; i <= P.cols; i++) {
      const x = (i + 0.5) * P.px, sens = i & 1 ? 1 : -1, coupe = x > PARC[0] && x < PARC[2];
      if (!coupe) for (const o of [-5.5, -1.83, 1.83, 5.5]) this.voie('z', x + o, sens, A, tire, 640, this.q.autos);
      for (const s of [-1, 1]) for (let z = -600; z < 600; z += 6.4) { const m = ((z % P.pz) + P.pz) % P.pz - P.pz / 2; if (Math.abs(m) < 14 || !A.chance(0.3 * this.q.autos) || (coupe && z > PARC[1] - 6 && z < PARC[3] + 6)) continue; garees.push([tire() & 1, x + s * 9.6, z, sens > 0 ? 0 : Math.PI]); }
    }
    for (let k = -P.rangs - 1; k <= P.rangs; k++) { const z = (k + 0.5) * P.pz; if (z > PARC[1] && z < PARC[3]) continue; this.voie('x', z + 2.7, 1, A, tire, 610, this.q.autos * 0.55); this.voie('x', z - 2.7, -1, A, tire, 610, this.q.autos * 0.55); }
    for (const a of this.autos) a.c = A.parmi(types[a.type].teintes);
    this.garees = garees.map(([type, x, z, r]) => ({ type, x, z, c0: Math.cos(r), c: A.parmi(types[type].teintes) }));
    this.mAutos = types.map((t, k) => { const nb = this.autos.filter((a) => a.type === k).length + this.garees.filter((a) => a.type === k).length; const m = new THREE.InstancedMesh(t.g, mat, Math.max(1, nb)); m.setColorAt(0, t.teintes[0]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); return m; });
    this.longueurs = types.map((t) => t.l); this.bougeAutos(0.01);
  }
  voie(axe, c, sens, A, tire, demi, dens) {
    const v = { axe, c, sens, demi, l: [] }; let s = -demi + A.entre(0, 30);
    while (s < demi - 14) { const a = { s, v: 8, type: tire(), voie: v }; if (axe === 'x' && a.type === 2) a.type = 1; v.l.push(a); this.autos.push(a); s += A.entre(12, 60) / Math.max(0.2, dens); }
    this.voies.push(v);
  }
  bougeAutos(dt) {
    const T = 24, f = this.t % T, vertAv = f < 12, vertRu = f > 13.5 && f < 22.5, M = this.Mv ??= new THREE.Matrix4(), e = M.elements;
    this.feuV.color.setRGB(...(vertAv ? [0.3, 3.4, 1.4] : [0.04, 0.16, 0.1])); this.feuR.color.setRGB(...(vertAv ? [0.25, 0.03, 0.02] : [4, 0.25, 0.1]));
    for (const V0 of this.voies) {
      const l = V0.l, n = l.length, per = V0.axe === 'z' ? P.pz : P.px, demiC = V0.axe === 'z' ? P.rue / 2 : AX, vert = V0.axe === 'z' ? vertAv : vertRu;
      for (let i = 0; i < n; i++) {
        const a = l[i], L = this.longueurs[a.type]; let libre = 60;
        if (n > 1) { const b = l[(i + 1) % n]; let d = b.s - a.s; if (d <= 0) d += V0.demi * 2; libre = d - (L + this.longueurs[b.type]) / 2 - 1.6; }
        if (!vert) { const r = a.s * V0.sens, m = ((r % per) + per) % per, arret = per / 2 - demiC - 7.2 - L / 2; const w = V0.sens > 0 ? arret - m : arret - (((-r % per) + per) % per === 0 ? 0 : m); if (w > -1.5 && w < libre) libre = Math.max(0, w); }
        const vise = Math.min(this.panique ? 15 : 11.5, Math.max(0, libre) * 0.75); a.v += borne(vise - a.v, -14 * dt, 4 * dt); if (libre < 0.3) a.v = 0; a.s += a.v * dt; if (a.s > V0.demi) { a.s -= V0.demi * 2; l.unshift(l.pop()); i = n; }
      }
    }
    const O = this.oeil, R2 = this.q.porteeAutos ** 2, nb = this.mAutos.map(() => 0);
    const ecrire = (type, c, a, b, x, z) => { e[0] = a; e[1] = 0; e[2] = -b; e[4] = 0; e[5] = 1; e[6] = 0; e[8] = b; e[9] = 0; e[10] = a; e[12] = x; e[13] = 0; e[14] = z; e[15] = 1; const m = this.mAutos[type], i = nb[type]++; m.setMatrixAt(i, M); m.setColorAt(i, c); };
    for (const a of this.autos) { const o = a.voie, r = a.s * o.sens, z = o.axe === 'z', x0 = z ? o.c : r, z0 = z ? r : o.c; if ((x0 - O.x) ** 2 + (z0 - O.z) ** 2 > R2) continue; ecrire(a.type, a.c, z ? o.sens : 0, z ? 0 : o.sens, x0, z0); }
    for (const a of this.garees) if ((a.x - O.x) ** 2 + (a.z - O.z) ** 2 < R2) ecrire(a.type, a.c, a.c0, 0, a.x, a.z);
    this.mAutos.forEach((m, k) => { m.count = nb[k]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
  }

  // ── passants ──
  passants() {
    const n = this.nP = Math.round(360 * this.q.passants), A = this.alea; if (!n) return;
    const blanc = [0xffffff, 0.95, 0], peau = [0xb98a6a, 0.8, 0], jean = [0x2a2f3a, 0.95, 0], part = (g, k) => { const a = new Float32Array(g.attributes.position.count).fill(k); g.setAttribute('aMembre', new THREE.BufferAttribute(a, 1)); return g; };
    const jambe = (s) => part(peindre(loft([{ y: 0, a: 0.06, b: 0.1, z: 0.03 }, { y: 0.1, a: 0.055, b: 0.06 }, { y: 0.85, a: 0.09, b: 0.1 }], { n: 6 }).translate(s * 0.09, 0, 0), jean), s), bras = (s) => part(peindre(loft([{ y: 0.78, a: 0.04, b: 0.045 }, { y: 1.42, a: 0.06, b: 0.07 }], { n: 5 }).translate(s * 0.25, 0, 0), blanc), s * 2);
    const g = assembler([jambe(-1), jambe(1), bras(-1), bras(1), part(peindre(loft([{ y: 0.8, a: 0.17, b: 0.12 }, { y: 1.1, a: 0.17, b: 0.12 }, { y: 1.4, a: 0.22, b: 0.13 }, { y: 1.5, a: 0.08, b: 0.08 }], { n: 8 }), blanc), 0), part(peindre(boule(0.11, 8, 6).scale(0.9, 1.15, 1).translate(0, 1.65, 0), peau), 0), part(peindre(boule(0.12, 8, 5).scale(0.95, 0.9, 1).translate(0, 1.71, -0.02), [0x2b1d15, 1, 0]), 0)]);
    const mat = matierePeinte({ metalness: 0 }, { bruit: 0.5 }), base = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { base(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float aMembre, aPhase;').replace('#include <begin_vertex>', `#include <begin_vertex>\n { float m = abs(aMembre), sg = sign(aMembre); if (m > .5) { float piv = m < 1.5 ? .86 : 1.4, a = sin(aPhase) * (m < 1.5 ? .62 : -.55) * sg, d = transformed.y - piv; transformed.y = piv + d * cos(a); transformed.z += d * sin(a); } transformed.y += abs(cos(aPhase)) * .035; }`); }; mat.customProgramCacheKey = () => 'passant';
    this.phaseP = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPhase', this.phaseP);
    this.mPass = new THREE.InstancedMesh(g, mat, n); this.mPass.frustumCulled = false; this.mPass.castShadow = this.q.details; const T = [0x2c3a55, 0x7a2f28, 0x3b3b3b, 0xb4a68c, 0x596b4a, 0xc08a2c, 0x86858a, 0x44586a, 0xa04a5a].map((h) => new THREE.Color(h));
    this.gens = Array.from({ length: n }, (_, i) => { let c, k; do { c = Math.round(A.entre(-3, 3)); k = Math.round(A.entre(-4, 5)); } while (this.auParc(c, k)); this.mPass.setColorAt(i, A.parmi(T)); return { cx: c * P.px, cz: k * P.pz, s: A() * 340, dir: A.chance(0.5) ? 1 : -1, v: A.entre(1.1, 1.8), ec: A.entre(0.9, 2.6), ph: A() * 6, peur: 0 }; });
    this.scene.add(this.mPass);
  }
  bougePassants(dt, menaces) {
    if (!this.nP) return; const M = this.Mv, e = M.elements, L = SLX, W = SLZ, per = 2 * (L + W);
    this.tourP = ((this.tourP ?? 0) + 1) % 6;
    this.gens.forEach((g, i) => {
      const s = ((g.s % per) + per) % per, h = L / 2 - g.ec, w = W / 2 - g.ec; let x, z, dx, dz;
      if (s < L) { x = -h + (s / L) * 2 * h; z = w; dx = 1; dz = 0; } else if (s < L + W) { x = h; z = w - ((s - L) / W) * 2 * w; dx = 0; dz = -1; } else if (s < 2 * L + W) { x = h - ((s - L - W) / L) * 2 * h; z = -w; dx = -1; dz = 0; } else { x = -h; z = -w + ((s - 2 * L - W) / W) * 2 * w; dx = 0; dz = 1; }
      x += g.cx; z += g.cz;
      if (i % 6 === this.tourP && menaces) { let pire = null, dm = 48 * 48; for (const m of menaces) { if (m.y > 40) continue; const d = (m.x - x) ** 2 + (m.z - z) ** 2; if (d < dm) { dm = d; pire = m; } } if (pire) { g.peur = 5; g.dir = (x - pire.x) * dx + (z - pire.z) * dz > 0 ? 1 : -1; } }
      g.peur = Math.max(0, g.peur - dt); const v = g.peur > 0 ? 5.4 : g.v; g.s += g.dir * v * dt; g.ph += v * dt * (g.peur > 0 ? 2.4 : 3.9); this.phaseP.array[i] = g.ph;
      dx *= g.dir; dz *= g.dir; e[0] = dz; e[1] = 0; e[2] = -dx; e[4] = 0; e[5] = 1; e[6] = 0; e[8] = dx; e[9] = 0; e[10] = dz; e[12] = x; e[13] = 0.16; e[14] = z; e[15] = 1; this.mPass.setMatrixAt(i, M);
    });
    this.mPass.instanceMatrix.needsUpdate = true; this.phaseP.needsUpdate = true;
  }

  // ── écrans de la place : réclames inventées ──
  ecrans() {
    const F = '"Saira Extra Condensed", Impact, sans-serif', ads = [
      (x, w, h) => { x.fillStyle = '#0e3b43'; x.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? '#f3c14b' : '#e8623a'; const b = 60 + 190 * Math.abs(Math.sin(i * 1.9)); x.fillRect(24 + i * 34, h - b, 26, b); } x.fillStyle = '#fff6e0'; x.font = `800 128px ${F}`; x.fillText('AMPLIS', 24, 120); x.fillText('VARENNE', 24, 226); },
      (x, w, h) => { x.fillStyle = '#c92a2a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffe9c4'; x.beginPath(); x.arc(w * 0.72, h * 0.55, 130, 0, 7); x.fill(); x.fillStyle = '#7a3b12'; x.beginPath(); x.arc(w * 0.72, h * 0.55, 100, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = `800 120px ${F}`; x.fillText('CAFÉ', 26, 130); x.fillText('MINUIT', 26, 236); x.font = `500 44px ${F}`; x.fillText('ouvert quand tu dors', 28, 300); },
      (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff8a3c'); g.addColorStop(1, '#c81e63'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#160a12'; x.font = `800 176px ${F}`; x.fillText('88.8', 30, 190); x.font = `700 74px ${F}`; x.fillText('RADIO DES QUAIS', 32, 280); x.lineWidth = 9; x.strokeStyle = '#160a12'; x.beginPath(); for (let i = 0; i < w; i += 4) x.lineTo(i, 350 + 34 * Math.sin(i * 0.07) * Math.sin(i * 0.011)); x.stroke(); },
      (x, w, h) => { x.fillStyle = '#f4efe2'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b5f8a'; x.beginPath(); x.ellipse(w * 0.6, h * 0.68, 170, 74, -0.1, 0, 7); x.fill(); x.beginPath(); x.moveTo(110, 200); x.quadraticCurveTo(170, 260, 170, 290); x.lineTo(120, 280); x.closePath(); x.fill(); x.font = `800 124px ${F}`; x.fillText('BALEINE', 26, 126); x.font = `500 46px ${F}`; x.fillText('le savon des grandes mains', 28, 182); },
      (x, w, h) => { x.fillStyle = '#101014'; x.fillRect(0, 0, w, h); x.fillStyle = '#f2a900'; x.fillRect(0, h * 0.62, w, h); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#101014' : '#f2a900'; x.fillRect(i * 34, h * 0.55, 34, 28); } x.fillStyle = '#f2a900'; x.font = `800 160px ${F}`; x.fillText('CITRON', 26, 170); x.fillStyle = '#101014'; x.font = `700 70px ${F}`; x.fillText('le taxi qui attend', 28, h * 0.62 + 104); },
      (x, w, h) => { x.fillStyle = '#231043'; x.fillRect(0, 0, w, h); x.strokeStyle = '#59f0dc'; x.lineWidth = 5; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(w / 2, h * 1.05, 60 + i * 40, 0, 7); x.stroke(); } x.fillStyle = '#fff'; x.font = `800 118px ${F}`; x.textAlign = 'center'; x.fillText('NUIT DU ROCK', w / 2, 140); x.font = `500 52px ${F}`; x.fillText('Halle du Port, samedi', w / 2, 206); x.textAlign = 'left'; }];
    const atlas = toile(1536, 768, (x) => ads.forEach((f, i) => { x.save(); x.translate((i % 3) * 512, Math.floor(i / 3) * 384); x.beginPath(); x.rect(0, 0, 512, 384); x.clip(); f(x, 512, 384); x.restore(); }));
    this.atlas = atlas; this.uEcran = { uT: { value: 0 }, uA: { value: atlas } };
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true, vertexShader: '#include <fog_pars_vertex>\n attribute float aN; varying vec2 vUv; flat varying float vN; void main(){ vUv = uv; vN = aN; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n }',
      fragmentShader: `#include <fog_pars_fragment>\n uniform sampler2D uA; uniform float uT; varying vec2 vUv; flat varying float vN; void main(){ float t = uT / 6. + vN * .37, k = mod(floor(t) + vN, 6.), f = fract(t); vec2 uv = vUv; float bal = smoothstep(.94, 1., f); float n = step(1. - bal, uv.x) > .5 ? mod(k + 1., 6.) : k; vec2 c = vec2(mod(n, 3.), 1. - floor(n / 3.)); vec2 w = (uv * .985 + .0075 + c) / vec2(3., 2.); vec3 col = texture2D(uA, w).rgb; float d = length(vFogDir); vec2 g = fract(uv * vec2(150., 112.)) - .5; col *= mix(1.35 - 2.2 * dot(g, g), 1., smoothstep(7., 24., d)); gl_FragColor = vec4(col * col * 1.55 + col * .12, 1.);\n#include <fog_fragment>\n }` });
    Object.assign(m.uniforms, this.uEcran); const p = [], u = [], nn = [], cadre = [];
    // [centre x, z, y, normale (axe, signe), largeur, hauteur]
    const pose = (x, z, y, axe, s, w, h, k) => { const T = axe === 'x' ? [0, -s] : [s, 0], d = 0.55, X = x + (axe === 'x' ? s * d : 0), Z = z + (axe === 'z' ? s * d : 0), q = (a, b) => [X + T[0] * a * w / 2, y + b * h / 2, Z + T[1] * a * w / 2]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(...q(a, b)); u.push((a + 1) / 2, (b + 1) / 2); nn.push(k); } cadre.push(peindre(poser(boite(axe === 'x' ? 0.5 : w + 0.6, h + 0.6, axe === 'x' ? w + 0.6 : 0.5), [x + (axe === 'x' ? s * 0.26 : 0), y, z + (axe === 'z' ? s * 0.26 : 0)]), [0x15161a, 0.5, 0.5])); };
    let k = 0; const O = V(132, 0, 84);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 0.3], [1, -0.28], [-1, 0.28], [-1, -0.3], [0.32, 1], [-0.3, 1], [0.3, -1], [-0.32, -1]]) for (const y of [15, 31, 47].slice(0, Math.abs(dx) === 1 ? (dz ? 2 : 3) : 2)) { const axe = Math.abs(dx) === 1 ? 'x' : 'z', o = V(132 + (axe === 'z' ? dx * 110 : 0), y, 84 + (axe === 'x' ? dz * 70 : 0)), d = axe === 'x' ? V(dx, 0, 0) : V(0, 0, dz), r = this.rayon(o, d, 130); if (!r || r.d < 40) continue; const c = o.clone().addScaledVector(d, r.d); const w = axe === 'x' ? 16 : 17; pose(c.x, c.z, y, axe, axe === 'x' ? -dx : -dz, w, 12, k++); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aN', new THREE.Float32BufferAttribute(nn, 1)); this.scene.add(new THREE.Mesh(g, m)); if (cadre.length) this.scene.add(new THREE.Mesh(assembler(cadre), this.mat));
  }

  update(dt, menaces, oeil) {
    this.t += dt; if (oeil) this.oeil.copy(oeil); for (const s of this.series) s.m.visible = Math.hypot(s.c.x - this.oeil.x, s.c.z - this.oeil.z) < s.portee; this.eau.material.userData.u.uTe.value = this.t; this.uEcran.uT.value = this.t;
    this.bougeAutos(Math.min(dt, 0.1)); this.bougePassants(dt, menaces);
  }
}
