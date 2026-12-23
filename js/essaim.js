// Comportement de l'Essaim : essaimer, viser, plonger, grimper aux façades. Chaque attaque s'annonce par une lueur avant de partir.
import * as THREE from 'three';
import { V, amorti, angle, borne, pas } from './outils.js';
import { fabrique, uAiles } from './betes.js';
import { Traits } from './fx.js';

export const BETES = {
  frelon: { nom: 'Frelon', pv: 34, rayon: 1.9, vit: 27, points: 100 }, rampant: { nom: 'Rampant', pv: 95, rayon: 2.3, vit: 11, points: 180 },
  raie: { nom: "Raie d'orage", pv: 820, rayon: 7, vit: 25, points: 900 }, cocon: { nom: 'Cocon', pv: 420, rayon: 3.4, vit: 0, points: 500 }, bourdon: { nom: 'Le Bourdon', pv: 5200, rayon: 13, vit: 9, points: 6000 },
};
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), ROSE = new THREE.Color(5, 0.7, 2.4), AMBRE = new THREE.Color(5, 2.2, 0.4);

class Bete {
  constructor(type, p, E) {
    const B = BETES[type]; Object.assign(this, { type, p: p.clone(), v: V(), pv: B.pv * (type === 'bourdon' ? 1 : E.durete), pvMax: B.pv * (type === 'bourdon' ? 1 : E.durete), rayon: B.rayon, nom: B.nom, mort: false, t: rnd(10), att: rnd(1.5, 4), etat: 'rode', te: 0, etourdi: 0, sol: type === 'rampant', cap: rnd(6.28), graine: rnd(100), alerte: 0 });
    this.f = fabrique(type); this.f.g.position.copy(p); E.scene.add(this.f.g); if (type === 'rampant') { this.n = V(0, 1, 0); this.haut = V(0, 1, 0); } if (type === 'raie') { this.angleR = rnd(6.28); this.alt = rnd(70, 110); } if (type === 'bourdon') { this.sacs = this.f.os.sacs.map(() => 260); this.phase = 1; this.f.os.battant.visible = true; }
  }
  /** Où viser : le sac encore vivant le plus proche pour le boss, le corps pour les autres. */
  point(o) { if (this.type !== 'bourdon') return this.p; let m = null, d = 1e9; for (const z of this.zones()) { if (z[2] < 1) continue; const k = z[0].distanceTo(o) - (z[3] === this.vise ? 4 : 0); if (k < d) { d = k; m = z; } } this.vise = m?.[3]; return m ? m[0] : this.p; }
  /** Points vulnérables : [position, rayon, multiplicateur, indice de sac]. */
  zones() {
    if (this.type === 'bourdon') {
      const l = this.sacs.map((s, i) => (s > 0 ? [this.f.os.sacs[i].getWorldPosition(V()), 2.3, 1, i] : null)).filter(Boolean); if (this.phase === 3 || !l.length) l.push([this.f.os.battant.localToWorld(V(0, -10.5, 0)), 3.6, 1.7, -1]); l.push([V(this.p.x, this.p.y + 10, this.p.z).addScaledVector(V(Math.sin(this.cap), 0, Math.cos(this.cap)), 3), 5.6, 0.45, -2], [V(this.p.x, this.p.y - 1, this.p.z), 7.6, 0.12, -3]); return l;
    }
    if (this.type === 'raie') { const a = V(Math.sin(this.cap), 0, Math.cos(this.cap)), c = V(a.z, 0, -a.x); return [[this.p.clone().addScaledVector(a, 2), 2.6, 1.25, 0], [this.p.clone().addScaledVector(c, 4.4), 2.4, 1, 0], [this.p.clone().addScaledVector(c, -4.4), 2.4, 1, 0], [this.p.clone().addScaledVector(c, 8.2), 1.9, 0.7, 0], [this.p.clone().addScaledVector(c, -8.2), 1.9, 0.7, 0]]; }
    return [[this.p, this.rayon * 0.92, 1, 0]];
  }
}

export class Essaim {
  constructor(scene, ville, fx, son) { this.scene = scene; this.ville = ville; this.fx = fx; this.son = son; this.l = []; this.tirs = []; this.ondes = []; this.tr = new Traits(scene, 320, 0.42, 0.75); this.durete = 1; this.jetons = 0; this.surMort = null; this.t = 0; this.anneaux = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.016, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.4, 1.05), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; scene.add(m); return m; }); }
  vide() { for (const b of this.l) this.scene.remove(b.f.g); this.l = []; this.tirs = []; this.ondes = []; this.boss = null; this.anneaux.forEach((a) => (a.visible = false)); }
  ajoute(type, p) { const b = new Bete(type, p, this); this.l.push(b); if (type === 'bourdon') this.boss = b; return b; }
  /** Un point d'arrivée en l'air, loin du joueur mais pas trop. */
  auLarge(c, d = 130, y = 60) { for (let i = 0; i < 20; i++) { const a = rnd(6.283), p = V(borne(c.x + Math.cos(a) * d, -590, 590), y + rnd(-12, 25), borne(c.z + Math.sin(a) * d, -620, 620)); if (!this.ville.rayon(V(p.x, 420, p.z), V(0, -1, 0), 420 - p.y)) return p; } return V(c.x, 190, c.z - 60); }
  /** Un carrefour proche du joueur, pour les rampants. */
  auSol(c, d = 80) { const i = Math.round((c.x - 66) / 132 + rnd(-1, 1)), k = Math.round((c.z - 42) / 84 + rnd(-1.4, 1.4)); void d; return V(borne(66 + i * 132, -594, 594) + rnd(-6, 6), 1, borne(42 + k * 84, -588, 588) + rnd(-4, 4)); }
  tire(p, dir, { v = 44, d = 7, c = ROSE, e = 1, vie = 4, guide = 0, chute = 0 } = {}) { if (this.tirs.length < 310) this.tirs.push({ p: p.clone(), v: dir.clone().multiplyScalar(v), d, c, e, t: vie, guide, chute }); }
  /** Direction pour toucher une cible mobile. */
  avance(p, J, v, k = 1) { const t = p.distanceTo(J.centre) / v; return V().copy(J.centre).addScaledVector(J.v, t * k).sub(p).normalize(); }

  blesse(b, d, p, zone = 0) {
    if (b.mort) return; b.f.u.uTouche.value = 0.45; b.alerte = 6;
    if (b.type === 'bourdon' && zone >= 0) { b.sacs[zone] -= d; b.pv -= d * 0.9; if (b.sacs[zone] <= 0 && b.f.os.sacs[zone].visible) { b.f.os.sacs[zone].visible = false; const q = b.f.os.sacs[zone].getWorldPosition(V()); this.fx.eclate(q, 2.4); this.son.cri(1); b.etourdi = 1.6; this.surSac?.(b.sacs.filter((s) => s > 0).length); } } else b.pv -= d;
    if (b.pv <= 0) this.tue(b, p);
  }
  tue(b) {
    if (b.mort) return; b.mort = true; const s = { frelon: 0.9, rampant: 1.3, raie: 3, cocon: 2.6, bourdon: 5 }[b.type]; this.son.cri(b.type === 'frelon' ? 0.4 : 0.8); this.fx.lampe;
    if (b.type === 'bourdon' || b.type === 'raie') { b.fin = b.type === 'bourdon' ? 5.5 : 2.4; b.vChute = 0; b.fT = 0; } else { this.fx.eclate(b.p, s); this.scene.remove(b.f.g); } this.surMort?.(b);
  }

  update(dt, J) {
    this.t += dt; uAiles.uT.value = this.t; let n = 0;
    for (const b of this.l) {
      b.t += dt; b.f.u.uTouche.value = amorti(b.f.u.uTouche.value, 0, 11, dt); b.alerte -= dt; if (b.mort) { if (b.fin > 0) this.agonie(b, dt); continue; } if (b.etourdi > 0) { b.etourdi -= dt; if (b.type !== 'bourdon') b.v.multiplyScalar(Math.exp(-3 * dt)); }
      this[b.type](b, dt, J); n++;
    }
    this.l = this.l.filter((b) => !b.mort || b.fin > 0); this.vivants = n; this.projectiles(dt, J); this.ondesDeChoc(dt, J);
  }
  agonie(b, dt) {
    b.fin -= dt; b.fT -= dt; b.vChute += 9 * dt; b.p.y = Math.max(this.ville.niveauSol(b.p.x, b.p.z) + 2, b.p.y - b.vChute * dt * (b.type === 'bourdon' ? 0.55 : 1.2)); if (b.type === 'raie') b.p.addScaledVector(V(Math.sin(b.cap), 0, Math.cos(b.cap)), 13 * dt); b.f.g.position.copy(b.p); b.f.g.rotation.z += dt * 0.35; b.f.g.rotation.x += dt * 0.12;
    if (b.fT <= 0) { b.fT = b.type === 'bourdon' ? 0.16 : 0.2; const r = b.rayon * 0.8; this.fx.explosion(b.p.clone().add(V(rnd(-r, r), rnd(-r, r), rnd(-r, r))), rnd(1, 2.4), {}); } if (b.fin <= 0) { this.fx.eclate(b.p, b.type === 'bourdon' ? 7 : 3.4); this.scene.remove(b.f.g); if (b.type === 'bourdon') { this.boss = null; this.surFin?.(); } }
  }

  // ── le frelon ──
  frelon(b, dt, J) {
    const c = J.centre, d = V().subVectors(c, b.p), D = d.length(); b.te += dt; let vm = BETES.frelon.vit, but;
    if (b.etat === 'rode') { const a = b.t * 0.42 * (b.graine > 50 ? 1 : -1) + b.graine, r = 24 + 9 * Math.sin(b.t * 0.7 + b.graine); but = V(c.x + Math.cos(a) * r, Math.max(8, c.y + 5 + 7 * Math.sin(b.t * 0.9 + b.graine * 2)), c.z + Math.sin(a) * r); if (D > 70) vm = 48; b.att -= dt; if (b.att <= 0 && D < 95 && this.jetons < 4 && !J.mort && this.ville.voit(b.p, c)) { b.etat = D < 34 && rnd() < 0.35 ? 'elan' : 'charge'; b.te = 0; this.jetons++; b.salve = 3; this.son.alerte(b.p.distanceTo(c)); } }
    else if (b.etat === 'charge') { but = b.p; vm = 6; b.f.u.uCanaux.value.z = 1 + 4 * b.te; if (b.te > 0.62) { b.te = 0.5; const o = b.p.clone().addScaledVector(d.clone().normalize(), 1.6); o.y -= 0.6; const v = this.avance(o, J, 54, 0.88); v.x += rnd(-0.03, 0.03); v.y += rnd(-0.03, 0.03); this.tire(o, v.normalize(), { v: 54, d: 6 }); this.son.crache(D); if (--b.salve <= 0) this.repos(b, 2.2, 4.6); } }
    else if (b.etat === 'elan') { if (b.te < 0.6) { but = b.p.clone().addScaledVector(d, -0.2); vm = 10; b.f.u.uCanaux.value.z = 1 + 5 * b.te; b.dive = d.clone().normalize(); } else { b.v.copy(b.dive).multiplyScalar(52); but = null; if (D < 2.8) { J.subir(12, b.p); b.v.multiplyScalar(-0.4); this.repos(b, 2.5, 4.5); } else if (b.te > 1.7) this.repos(b, 2.5, 4.5); } }
    if (b.etourdi > 0) { but = null; b.v.y -= 6 * dt; } if (but) { const w = V().subVectors(but, b.p), l = w.length(); w.multiplyScalar(Math.min(vm, l * 1.8) / Math.max(l, 0.01)); for (const o of this.l) if (o !== b && o.type === 'frelon') { const q = V().subVectors(b.p, o.p), m = q.lengthSq(); if (m < 45 && m > 0.01) w.addScaledVector(q, 26 / m); } const r = b.v.lengthSq() > 9 && this.ville.rayon(b.p, b.v.clone().normalize(), 20, 2); if (r) { w.addScaledVector(r.n, 26); w.y += 17; } b.v.lerp(w, 1 - Math.exp(-2.6 * dt)); }
    b.p.addScaledVector(b.v, dt); const n = this.ville.repousse(b.p, 1.5); if (n) b.v.addScaledVector(n, Math.max(0, -b.v.dot(n)) * 1.3); const vis = b.etat === 'rode' && b.v.length() > 24 ? b.v : d; b.cap += angle(Math.atan2(vis.x, vis.z) - b.cap) * (1 - Math.exp(-6 * dt)); const g = b.f.g, o = b.f.os; g.position.copy(b.p); g.rotation.set(borne(-d.y / Math.max(D, 1), -0.6, 0.6) * 0.6 + borne(b.v.length() / 60, 0, 0.5), b.cap, borne((b.v.x * Math.cos(b.cap) - b.v.z * Math.sin(b.cap)) / -40, -0.6, 0.6), 'YXZ');
    o.queue.rotation.x = b.etat === 'charge' ? -1.15 * pas(0, 0.45, b.te) : 0.25 + Math.sin(b.t * 5) * 0.08; this.bat(o.ailes, b.t * 78, 0.55);
  }
  bat(l, t, a) { l.forEach(([g, d], i) => { const w = Math.sin(t + i * 1.4) * a; g.rotation.z = 0.25 + w - i * 0.12; d.rotation.z = -0.25 - w + i * 0.12; g.rotation.y = 0.15 + i * 0.5; d.rotation.y = -0.15 - i * 0.5; }); }
  repos(b, a, c) { b.etat = 'rode'; b.te = 0; b.att = rnd(a, c) / this.rythme; b.f.u.uCanaux.value.z = 1; this.jetons = Math.max(0, this.jetons - 1); }
  get rythme() { return 0.85 + this.durete * 0.2; }

  // ── le rampant : au sol, puis à la verticale ──
  rampant(b, dt, J) {
    const c = J.centre, d = V().subVectors(c, b.p), D = d.length(), h = Math.hypot(d.x, d.z); b.te += dt; b.att -= dt; const mur = b.n.y < 0.5; let v = V();
    if (b.etat === 'saut') { b.v.y -= 24 * dt; b.p.addScaledVector(b.v, dt); if (D < 3.4 && !b.mordu) { b.mordu = true; J.subir(16, b.p); } const n = this.ville.repousse(b.p, 0.9); if (n && b.te > 0.15) { b.etat = 'rode'; b.te = 0; b.att = rnd(2.4, 4) / this.rythme; b.n.copy(Math.abs(n.y) > 0.5 ? V(0, 1, 0) : n); this.fx.secousse += D < 40 ? 0.15 : 0; } }
    else if (b.etourdi <= 0) {
      if (b.etat === 'rode') { const vit = BETES.rampant.vit * (D > 90 ? 1.8 : 1); if (mur) { const veut = c.y - 2 - b.p.y; v.set(0, borne(veut, -1, 1), 0); const t = V(b.n.z, 0, -b.n.x); v.addScaledVector(t, borne(d.dot(t) / 14, -1, 1)); v.normalize().multiplyScalar(vit); } else if (h > 9) v.set(d.x / h, 0, d.z / h).multiplyScalar(vit);
        if (b.att <= 0 && !J.mort && this.jetons < 4) { if (D < 34 && rnd() < 0.55) { b.etat = 'ramasse'; b.te = 0; this.jetons++; } else if (D < 85 && this.ville.voit(b.p.clone().addScaledVector(b.n, 1.4), c)) { b.etat = 'vise'; b.te = 0; this.jetons++; this.son.alerte(D); } else b.att = 0.6; } }
      else if (b.etat === 'ramasse') { if (b.te > 0.55) { const t = borne(D / 26, 0.45, 1.2); b.v.copy(d).addScaledVector(J.v, t * 0.6).divideScalar(t); b.v.y += 12 * t; b.etat = 'saut'; b.te = 0; b.mordu = false; this.jetons = Math.max(0, this.jetons - 1); this.son.cri(0.5); } }
      else if (b.etat === 'vise') { if (b.te > 0.7) { const o = b.p.clone().addScaledVector(b.n, 1.3); for (let i = -1; i <= 1; i++) { const q = this.avance(o, J, 40, 0.8); q.applyAxisAngle(V(0, 1, 0), i * 0.09); this.tire(o, q, { v: 40, d: 7, c: AMBRE, e: 1.15 }); } this.son.crache(D); this.jetons = Math.max(0, this.jetons - 1); b.etat = 'rode'; b.att = rnd(2.2, 4.2) / this.rythme; } }
      b.v.lerp(v, 1 - Math.exp(-6 * dt)); const av = b.p.clone(); b.p.addScaledVector(b.v, dt);
      if (mur) { b.p.addScaledVector(b.n, -4 * dt); const n = this.ville.repousse(b.p, 0.8); if (n && n.y > 0.6) b.n.set(0, 1, 0); else if (!n) { b.sansMur = (b.sansMur ?? 0) + dt; if (b.sansMur > 0.25) { b.n.set(0, 1, 0); b.v.addScaledVector(d.clone().setY(0).normalize(), 5); } } else b.sansMur = 0; }
      else { const s = this.ville.appui(b.p.x, b.p.y, b.p.z, 0.4) + 0.75; if (b.p.y > s + 0.3) { b.vy = (b.vy ?? 0) - 26 * dt; b.p.y = Math.max(s, b.p.y + b.vy * dt); } else { b.p.y = s; b.vy = 0; } const q = V(b.p.x, b.p.y + 0.5, b.p.z), n = this.ville.repousse(q, 0.95); b.p.x = q.x; b.p.z = q.z; if (n && Math.abs(n.y) < 0.4 && (c.y > b.p.y + 7 || h > 16)) { b.n.copy(n).setY(0).normalize(); b.sansMur = 0; } }
      b.fige = b.p.distanceTo(av) < 2.5 * dt && b.etat === 'rode' && D > 26 ? (b.fige ?? 0) + dt : 0; if (b.fige > 2.2) { b.fige = 0; b.n.set(0, 1, 0); b.etat = 'saut'; b.te = 0; b.mordu = false; b.v.copy(d).setY(0).normalize().multiplyScalar(13).setY(19); }
      for (const o of this.l) if (o !== b && o.type === 'rampant') { const q = V().subVectors(b.p, o.p), m = q.lengthSq(); if (m < 14 && m > 0.01) b.p.addScaledVector(q, (dt * 3) / m); }
    }
    b.haut.lerp(b.etat === 'saut' ? V(0, 1, 0) : b.n, 1 - Math.exp(-9 * dt)).normalize(); const f = (b.v.length() > 1.5 && b.etat !== 'vise' ? b.v.clone() : d.clone()).addScaledVector(b.haut, -(b.v.length() > 1.5 && b.etat !== 'vise' ? b.v : d).dot(b.haut)); if (f.lengthSq() > 0.01) { f.normalize(); (b.fr ??= f.clone()).lerp(f, 1 - Math.exp(-8 * dt)).addScaledVector(b.haut, -b.fr.dot(b.haut)).normalize(); const x = V().crossVectors(b.haut, b.fr); b.f.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, b.haut, b.fr)); }
    b.f.g.position.copy(b.p).addScaledVector(b.haut, b.etat === 'ramasse' ? -0.25 : 0.25); b.pas = (b.pas ?? 0) + (b.v.length() * 0.75 + (b.etourdi > 0 ? 9 : 0)) * dt; const o = b.f.os, sa = b.etat === 'saut'; for (const q of o.pattes) { const ph = b.pas * 1.25 + (((q.i + (q.s > 0 ? 0 : 1)) % 2) * Math.PI), s = Math.sin(ph), k = Math.cos(ph), m = borne(b.v.length() / 5, 0, 1); q.h.rotation.y = q.s * ((1 - q.i) * 0.55 * -1 + s * 0.38 * m); q.h.rotation.z = sa ? 0.9 : 0.62 + Math.max(0, k) * 0.32 * m - (b.etat === 'ramasse' ? 0.3 : 0); q.b.rotation.z = sa ? -0.7 : -1.62 - Math.max(0, k) * 0.2 * m; }
    const ou = b.etat === 'vise' ? 0.75 * pas(0, 0.5, b.te) : 0.18 + 0.14 * Math.sin(b.t * 6); o.crocs[0].rotation.y = ou; o.crocs[1].rotation.y = -ou; b.f.u.uCanaux.value.y = b.etat === 'vise' || b.etat === 'ramasse' ? 1 + 2 * Math.abs(Math.sin(b.te * 16)) : 1;
  }

  // ── la raie : longues courbes, éclairs, puis largage ──
  raie(b, dt, J) {
    const c = J.centre; b.te += dt; b.att -= dt; b.angleR += dt * 0.2; const R = 105, but = V(c.x * 0.6 + 40 + Math.cos(b.angleR) * R, b.alt, c.z * 0.6 + 30 + Math.sin(b.angleR) * R); const a = V(Math.sin(b.cap), 0, Math.cos(b.cap)), r = this.ville.rayon(b.p, a, 90, 7); if (r) b.alt = Math.min(250, b.alt + 45 * dt); else b.alt = amorti(b.alt, Math.max(62, c.y + 26), 0.15, dt);
    const w = V().subVectors(but, b.p); const cap = Math.atan2(w.x, w.z), dc = angle(cap - b.cap); b.cap += borne(dc, -0.75 * dt, 0.75 * dt); const vit = BETES.raie.vit * (b.etourdi > 0 ? 0.3 : 1); b.v.set(Math.sin(b.cap) * vit, borne((but.y - b.p.y) * 0.8, -12, 16), Math.cos(b.cap) * vit); b.p.addScaledVector(b.v, dt); this.ville.repousse(b.p, 5); b.f.os.uB.value += dt * 2.5; b.f.g.position.copy(b.p); b.f.g.rotation.set(borne(-b.v.y * 0.03, -0.5, 0.5), b.cap, borne(-dc * 0.7, -0.6, 0.6), 'YXZ');
    const D = b.p.distanceTo(c); if (b.etat === 'rode' && b.att <= 0 && !J.mort) { b.etat = rnd() < 0.6 && D < 120 ? 'orage' : 'ponte'; b.te = 0; b.nb = 0; this.son.alerte(D * 0.5); }
    if (b.etat === 'orage') { b.f.u.uCanaux.value.x = 1 + 2.4 * Math.abs(Math.sin(b.te * 14)); if (b.te < 1.1) { if (Math.random() < dt * 22) this.fx.rub.eclair(b.p.clone().add(V(rnd(-7, 7), -0.6, rnd(-3, 3))), b.p.clone().add(V(rnd(-7, 7), rnd(-3, 0), rnd(-3, 3))), { c: [2.6, 0.7, 2.6], l: 0.1 }); b.vise ??= c.clone(); b.vise.lerp(c, 1 - Math.exp(-5 * dt)); } else if (b.te > 1.1 + b.nb * 0.34) { b.nb++; const o = b.p.clone().add(V(0, -1, 0)); const f = c.clone().addScaledVector(J.v, 0.05).lerp(b.vise ?? c, 0.55), di = f.clone().sub(o), l = di.length() + 6; di.normalize(); const m = this.ville.rayon(o, di, l), e = o.clone().addScaledVector(di, m ? m.d : l); for (let i = 0; i < 3; i++) this.fx.rub.eclair(o, e, { c: [3.4, 1, 3], l: i ? 0.12 : 0.4, vie: 0.26, desordre: 0.05 }); this.son.eclair(D); this.fx.impact(e, null, [3, 0.9, 2.6]); const q = V().subVectors(c, o), k = borne(q.dot(di), 0, e.distanceTo(o)); if (o.clone().addScaledVector(di, k).distanceTo(c) < 2.6) J.subir(11, o); b.vise.lerp(c, 0.8); if (b.nb >= 4) { b.etat = 'rode'; b.att = rnd(4, 6.5) / this.rythme; b.vise = null; b.f.u.uCanaux.value.x = 1; } } }
    else if (b.etat === 'ponte') { if (b.te > 0.4 + b.nb * 0.16) { b.nb++; const v = V(rnd(-1, 1), rnd(-0.9, -0.2), rnd(-1, 1)).normalize(); this.tire(b.p.clone().add(V(rnd(-6, 6), -1.6, rnd(-3, 3))), v, { v: 20, d: 8, guide: 1.7, vie: 6.5, e: 1.5, c: AMBRE }); if (b.nb >= 12) { b.etat = 'rode'; b.att = rnd(4, 6) / this.rythme; } } }
  }

  // ── le cocon : ne bouge pas, pond ──
  cocon(b, dt, J) {
    b.att -= dt; const p = 1 + Math.sin(b.t * 2.2) * 0.035 + (b.att < 1 ? 0.12 * (1 - b.att) : 0); b.f.os.corps.scale.set(p, 2 - p, p); b.f.g.position.copy(b.p); b.f.g.rotation.set(b.incl?.x ?? 0, b.graine, b.incl?.z ?? 0); b.f.u.uCanaux.value.x = 0.7 + 0.9 * Math.max(0, Math.sin(b.t * 2.2)) + (b.att < 1 ? 1.6 : 0);
    if (b.att <= 0) { b.att = rnd(9, 13) / this.rythme; if (this.l.filter((x) => x.type === 'frelon' && !x.mort).length < 10) { const f = this.ajoute('frelon', b.p.clone().add(V(rnd(-3, 3), 4.5, rnd(-3, 3)))); f.v.set(rnd(-8, 8), 14, rnd(-8, 8)); this.fx.norm.ne(b.p.clone().add(V(0, 4, 0)), V(0, 4, 0), { vie: 1, t0: 1, t1: 5, c: [0.4, 0.12, 0.26], a: 0.6, genre: 3 }); this.son.cri(0.3); } } void J;
  }

  // ── le Bourdon ──
  bourdon(b, dt, J) {
    const c = J.centre, o = b.f.os, n = b.sacs.filter((s) => s > 0).length; b.te += dt; b.att -= dt; const ph = n === 0 ? 3 : n <= 3 ? 2 : 1; if (ph !== b.phase) { b.phase = ph; this.surPhase?.(ph); b.etourdi = 2; b.etat = 'rode'; b.att = 2.2; this.son.glas(1); }
    const R = ph === 1 ? 0 : 38, a = b.t * 0.16, but = V(132 + Math.cos(a) * R * 0.9, 58 + 9 * Math.sin(b.t * 0.35), 84 + Math.sin(a) * R * 0.45); if (b.entree > 0) { b.entree -= dt; but.y += b.entree * 24; }
    b.p.lerp(but, 1 - Math.exp(-(b.entree > 0 ? 1.6 : 0.8) * dt)); const d = V().subVectors(c, b.p); if (b.etourdi <= 0) b.cap += angle(Math.atan2(d.x, d.z) - b.cap) * (1 - Math.exp(-1.1 * dt)); b.f.g.position.copy(b.p); b.f.g.rotation.set(0.06 * Math.sin(b.t * 0.8), b.cap, 0.05 * Math.sin(b.t * 0.63)); this.bat(o.ailes, b.t * 46, 0.42); const bal = b.etat === 'glas' ? Math.sin(b.te * 5.2) * 0.42 * Math.min(1, b.te) : Math.sin(b.t * 0.9) * 0.05 + (b.etourdi > 0 ? Math.sin(b.t * 13) * 0.05 : 0); o.cloche.rotation.x = bal; o.battant.rotation.x = -bal * 1.7; o.battant.children[0].position.y = ph === 3 ? -7.5 : -4; b.f.u.uCanaux.value.z = ph === 3 ? 1.3 + 0.5 * Math.sin(b.t * 7) : 1 + 0.25 * Math.sin(b.t * 3);
    if (b.etourdi > 0 || b.entree > 0 || J.mort) return; const D = d.length(), k = ph === 3 ? 0.62 : ph === 2 ? 0.8 : 1;
    if (b.etat === 'rode') { if (b.att <= 0) { const l = ['gerbe', 'glas', 'spirale', 'ponte']; if (this.l.length > 7) l.pop(); do b.etat = l[Math.floor(rnd(l.length))]; while (b.etat === b.dern); b.dern = b.etat; b.te = 0; b.nb = 0; this.son.alerte(20); } }
    else if (b.etat === 'gerbe') { if (b.te > 0.7 + b.nb * 0.42 * k) { b.nb++; const s = b.p.clone().add(V(Math.sin(b.cap) * 12, 8, Math.cos(b.cap) * 12)); for (let i = -3; i <= 3; i++) for (const e of [-0.06, 0.06]) { const v = this.avance(s, J, 50, 0.7).applyAxisAngle(V(0, 1, 0), i * 0.1); v.y += e; this.tire(s, v.normalize(), { v: 50, d: 7 }); } this.son.crache(D * 0.5); if (b.nb >= (ph === 1 ? 3 : 5)) this.finBoss(b, k); } }
    else if (b.etat === 'glas') { if (b.te > 1.2 + b.nb * 1.15 * k) { b.nb++; this.ondes.push({ o: V(b.p.x, b.p.y - 8, b.p.z), y: c.y, r: 10, fait: false }); this.son.glas(0.8); this.fx.secousse += 0.45; if (b.nb >= (ph === 1 ? 2 : 3)) this.finBoss(b, k); } }
    else if (b.etat === 'spirale') { if (b.te > 0.6 + b.nb * 0.07) { b.nb++; const s = b.p.clone().add(V(0, -7, 0)), br = ph === 1 ? 3 : 4; for (let i = 0; i < br; i++) { const g = b.nb * 0.19 + (i / br) * 6.283; this.tire(s.clone().add(V(Math.cos(g) * 12, 0, Math.sin(g) * 12)), V(Math.cos(g), borne(d.y / Math.max(D, 1), -0.5, 0.5) + 0.12 * Math.sin(b.nb * 0.4), Math.sin(g)).normalize(), { v: 27, d: 7, c: AMBRE, vie: 5.5, e: 1.3 }); } if (b.nb % 6 === 0) this.son.crache(D * 0.6); if (b.nb >= 46) this.finBoss(b, k); } }
    else if (b.etat === 'ponte') { if (b.te > 0.5 + b.nb * 0.5) { b.nb++; const f = this.ajoute(ph > 1 && b.nb === 2 ? 'rampant' : 'frelon', b.p.clone().add(V(rnd(-5, 5), -14, rnd(-5, 5)))); f.v.set(rnd(-12, 12), -4, rnd(-12, 12)); if (b.nb >= 3) this.finBoss(b, k); } }
  }
  finBoss(b, k) { b.etat = 'rode'; b.te = 0; b.att = rnd(1.4, 2.4) * k; }

  /** Le glas : un anneau à l'altitude du joueur. Il faut monter ou descendre pour passer. */
  ondesDeChoc(dt, J) { this.ondes = this.ondes.filter((o, i) => { o.r += 46 * dt; const m = this.anneaux[i % 3]; m.visible = true; m.position.set(o.o.x, o.y, o.o.z); m.scale.set(o.r, 34, o.r); m.material.opacity = borne(1.4 - o.r / 130, 0, 1); const h = Math.hypot(J.centre.x - o.o.x, J.centre.z - o.o.z); if (!o.fait && o.r > h) { o.fait = true; if (Math.abs(J.centre.y - o.y) < 3.6) J.subir(20, o.o); } return o.r < 175; }); for (let i = this.ondes.length; i < 3; i++) this.anneaux[i].visible = false; }
  projectiles(dt, J) {
    this.tr.debut(); const c = J.centre, R = J.bouclier ? 2.2 : 1.15;
    this.tirs = this.tirs.filter((q) => {
      q.t -= dt; if (q.t <= 0) return false; if (q.guide) { const w = V().subVectors(c, q.p).normalize().multiplyScalar(34); q.v.lerp(w, 1 - Math.exp(-q.guide * dt)); } if (q.renvoye) { /* parti vers l'Essaim */ } const l = q.v.length() * dt, d = q.v.clone().normalize();
      if (!q.renvoye) { const w = V().subVectors(c, q.p), k = borne(w.dot(d), 0, l); if (q.p.clone().addScaledVector(d, k).distanceToSquared(c) < R * R) { const r = J.subir(q.d, q.p); if (r === 'pare') { q.v.multiplyScalar(-1.5); q.renvoye = true; q.guide = 0; q.c = new THREE.Color(0.8, 3.6, 3.2); q.t = 2.5; return true; } if (r !== 'evite') { this.fx.impact(q.p, null, [2, 0.5, 1.2], 0.4); return false; } } }
      else for (const b of this.l) if (!b.mort && b.p.distanceToSquared(q.p) < b.rayon * b.rayon * 1.3) { this.blesse(b, 18, q.p, b.type === 'bourdon' ? -1 : 0); this.fx.impact(q.p, null); return false; }
      if (q.t < 5.8) { const m = this.ville.rayon(q.p, d, l + 0.2); if (m) { this.fx.impact(q.p.clone().addScaledVector(d, m.d), m.n, [2.6, 0.6, 1.5]); return false; } } q.p.addScaledVector(q.v, dt); this.tr.pose(q.p, q.v, q.c, q.e); return true;
    }); this.tr.fin();
  }
  /** Le Larsen efface les tirs pris dans le cône. */
  efface(o, d, port, cos) { this.tirs = this.tirs.filter((q) => { const w = V().subVectors(q.p, o), l = w.length(); if (l < port && w.dot(d) / l > cos) { this.fx.add.ne(q.p, V(), { vie: 0.2, t0: 1, t1: 0.2, c: [0.6, 2.6, 2.4] }); return false; } return true; }); }
}
