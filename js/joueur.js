// Le pilote : au sol, en stationnaire ou en vol rapide. Les ordres donnés à la voix passent par le même chemin que les touches.
import * as THREE from 'three';
import { V, amorti, angle, borne, mele } from './outils.js';
import { Armure } from './armure.js';
import { BORD, LIEUX } from './ville.js';

export const REGLAGE = { marche: 7.2, stationnaire: 25, montee: 19, rapide: 72, turbo: 96, rayon: 0.62, coque: 100, energie: 100, regen: 13, missiles: 12, regenMissile: 0.62, larsen: 9 };
const HAUT = V(0, 1, 0);

export class Joueur {
  constructor(scene, ville, fx, son) {
    this.ville = ville; this.fx = fx; this.son = son; this.a = new Armure(); scene.add(this.a.groupe); this.p = V(); this.v = V(); this.centre = V(); this.avant = V(0, 0, -1); this.dir = V(0, 0, -1); this.tr = null; this.reinit();
  }
  reinit(p = LIEUX.atelier) {
    this.bonus = { coque: 0, missiles: 0, cadence: 0, larsen: 0, vitesse: 0, degats: 0 }; this.p.set(p.x, p.y, p.z + 12); this.v.set(0, 0, 0); this.mode = 'sol'; this.cap = 0; this.yaw = 0; this.pitch = -0.08; this.coque = this.coqueMax; this.energie = REGLAGE.energie; this.missiles = this.missilesMax; this.trousses = 2; this.larsenT = 0; this.bouclier = false; this.bouclierVoix = false; this.esq = 0; this.invul = 0; this.choc = 0; this.pose = null; this.poseT = 0; this.roulis = 0; this.vit = 0; this.mort = false; this.ordre = null; this.auto = false; this.cible = null; this.attenteRegen = 0; this.virage = 0; this.stats = { tires: 0, touches: 0 }; this.camInit = false; this.p1 = false;
  }
  get coqueMax() { return REGLAGE.coque + this.bonus.coque; } get missilesMax() { return REGLAGE.missiles + this.bonus.missiles; } get larsenMax() { return REGLAGE.larsen * (1 - this.bonus.larsen); }
  /** Un ordre de déplacement : { type, t (durée), cible } */
  ordonner(type, o = {}) { this.ordre = { type, t: o.t ?? 2.4, yaw0: this.yaw, ...o }; if (this.mode === 'sol' && !['atterrir', 'stationnaire', 'gauche', 'droite', 'demitour'].includes(type)) this.decoller(); }
  decoller() { if (this.mode !== 'sol') return; this.mode = 'vol'; this.v.y = 13; this.son.decollage(); this.fx.norm.ne(this.p, V(0, 0.4, 0), { vie: 1.4, t0: 0.6, t1: 5, c: [0.4, 0.36, 0.33], a: 0.5, genre: 3 }); this.p1 = true; }
  avantCam(o = V()) { const c = Math.cos(this.pitch); return o.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }

  /** Transforme l'ordre vocal ou le pilote automatique en commandes. */
  piloter(e, dt, menace) {
    const O = this.ordre, manuel = Math.abs(e.av) + Math.abs(e.dr) > 0.3 || e.haut || e.bas || e.rapide; if (manuel && O) this.ordre = null;
    const vers = (c, dist, vite) => { // rejoint un point en passant au-dessus des toits
      const d = V().subVectors(c, this.centre), h = Math.hypot(d.x, d.z), y = Math.atan2(-d.x, -d.z), k = 1 - Math.exp(-3.2 * dt); this.yaw += angle(y - this.yaw) * k; let pit = Math.atan2(d.y, h); const f = V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = h > 25 && this.ville.rayon(this.centre, f, Math.min(h, 95), 1.5); if (r) { pit = 1.15; e.haut = true; if (r.d < 26) { e.av = 0.15; e.rapide = false; } } this.pitch += (borne(pit, -1.2, 1.2) - this.pitch) * k; if (h > dist) { if (!(r && r.d < 26)) e.av = 1; e.rapide = vite && h > dist + 45 && Math.abs(angle(y - this.yaw)) < 0.5; } else if (Math.abs(d.y) > 6) { if (d.y > 0) e.haut = true; else e.bas = true; } return h <= dist && Math.abs(d.y) < 14;
    };
    if (this.ordre) {
      O.t -= dt; const f = O.type;
      if (f === 'monter') e.haut = true; else if (f === 'descendre') e.bas = true; else if (f === 'avancer') e.av = 1; else if (f === 'reculer') e.av = -1; else if (f === 'cotegauche') e.dr = -1; else if (f === 'cotedroit') e.dr = 1; else if (f === 'rapide') { e.av = 1; e.rapide = true; this.eviter(e, dt); }
      else if (f === 'gauche' || f === 'droite' || f === 'demitour') { const c = O.yaw0 + (f === 'gauche' ? Math.PI / 2 : f === 'droite' ? -Math.PI / 2 : Math.PI); this.yaw += angle(c - this.yaw) * (1 - Math.exp(-6 * dt)); if (Math.abs(angle(c - this.yaw)) < 0.03) O.t = 0; if (O.vite) { e.av = 1; e.rapide = true; } }
      else if (f === 'stationnaire') { this.v.multiplyScalar(Math.exp(-4 * dt)); } else if (f === 'atterrir') { e.bas = true; O.t = 1; if (this.mode === 'sol') O.t = 0; } else if (f === 'aller') { O.t = 1; if (vers(O.cible, O.dist ?? 14, true)) { O.t = 0; if (O.poser) this.ordonner('atterrir'); } }
      if (O.t <= 0 && this.ordre === O) this.ordre = null;
    } else if (this.auto && !manuel && !this.mort) {
      if (this.mode === 'sol') this.decoller(); const c = menace; if (c) { const loin = vers(V(c.p.x, c.p.y + (c.sol ? 14 : 4), c.p.z), c.rayon > 6 ? 55 : 30, true); const d = this.centre.distanceTo(c.p), vu = this.ville.voit(this.centre, c.p); if (!vu && d < 130) { e.haut = true; e.av = d > 45 ? 0.6 : 0; e.rapide = false; } if (d < 130 && vu) { this.viser(c.p, dt, 7); e.tir = true; e.missile ||= false; this.autoT = (this.autoT ?? 0) + dt; if (this.autoT > 5) { this.autoT = 0; e.autoMissile = true; } if (d < 38) { e.dr = Math.sin(this.a.t * 0.5) > 0 ? 1 : -1; if (d < 16) e.av = -1; } if (d < 34 + c.rayon && this.larsenT <= 0) e.larsen = true; if (c.etat === 'glas') { e.haut = Math.sin(this.a.t * 1.7) > 0; e.bas = !e.haut; } if ((c.etat === 'gerbe' || c.etat === 'orage') && this.energie > (this.bouclier ? 15 : 60)) e.bouclier = true; } void loin; }
    }
    return e;
  }
  eviter(e, dt) { const f = this.avantCam(), r = this.ville.rayon(this.centre, f, 85, 1.5); if (r && r.d < 80) this.pitch = Math.min(1.1, this.pitch + dt * 2.4); else if (this.centre.y > 150 && this.pitch > -0.1) this.pitch -= dt * 0.8; else if (this.pitch > 0.12) this.pitch -= dt * 0.7; }
  viser(c, dt, k = 5) { const d = V().subVectors(c, this.camera?.position ?? this.centre), y = Math.atan2(-d.x, -d.z), p = Math.atan2(d.y, Math.hypot(d.x, d.z)), a = 1 - Math.exp(-k * dt); this.yaw += angle(y - this.yaw) * a; this.pitch += (p - this.pitch) * a; }

  update(dt, e, menace) {
    const R = REGLAGE; this.t = (this.t ?? 0) + dt; this.invul = Math.max(0, this.invul - dt); this.larsenT = Math.max(0, this.larsenT - dt); this.choc = Math.max(0, this.choc - dt * 1.9); this.poseT -= dt; if (this.poseT <= 0) this.pose = null; this.attenteRegen -= dt;
    if (!this.mort) {
      this.yaw -= (e.sdx * 0.0022 + e.cx * 2.9 * dt); this.pitch = borne(this.pitch - (e.sdy * 0.002 + e.cy * 2.1 * dt) * (this.inverse ? -1 : 1), -1.35, 1.35); this.piloter(e, dt, menace);
      if (this.cible && (this.cible.mort || this.cible.p.distanceTo(this.centre) > 320)) this.cible = null; if (this.cible && !this.auto) this.viser(this.cible.point(this.centre), dt, Math.abs(e.sdx) + Math.abs(e.sdy) > 6 ? 0.6 : 4.5);
    } else { e = { av: 0, dr: 0 }; }
    // énergie et bouclier
    const veut = (e.bouclier || this.bouclierVoix) && !this.mort; if (veut && !this.bouclier && this.energie > 12) { this.bouclier = true; this.son.bouclier(true); } if (this.bouclier && (!veut || this.energie <= 0)) { this.bouclier = false; this.bouclierVoix = false; this.son.bouclier(false); }
    if (this.bouclier) { this.energie = Math.max(0, this.energie - 11 * dt); this.attenteRegen = 0.8; } else if (this.attenteRegen <= 0) this.energie = Math.min(R.energie, this.energie + R.regen * dt); this.missiles = Math.min(this.missilesMax, this.missiles + R.regenMissile * dt);
    const n = Math.hypot(e.av, e.dr), av = n > 1 ? e.av / n : e.av, dr = n > 1 ? e.dr / n : e.dr, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), f = this.avantCam(this.avant); let pouss = 0; const mode0 = this.mode;
    if (e.esquive && this.esq <= 0 && this.energie >= 12 && !this.mort) { if (this.mode === 'sol') this.decoller(); this.energie -= 12; this.attenteRegen = 0.5; this.esq = 0.42; this.invul = Math.max(this.invul, 0.4); const c = Math.abs(dr) > 0.2 ? Math.sign(dr) : Math.random() < 0.5 ? -1 : 1; this.dEsq = V(cy * c, 0, -sy * c).addScaledVector(V(-sy, 0, -cy), av * 0.5).normalize(); this.a.vrille = -c * 6.283; this.son.esquive(); }
    if (this.mode === 'sol') {
      const vx = (-sy * av + cy * dr) * R.marche * (e.rapide ? 1.5 : 1), vz = (-cy * av - sy * dr) * R.marche * (e.rapide ? 1.5 : 1), k = this.choc > 0.25 ? 0.15 : 1; this.v.x = amorti(this.v.x, vx * k, 11, dt); this.v.z = amorti(this.v.z, vz * k, 11, dt); this.v.y -= 28 * dt; if (e.decolle) this.decoller(); else if (e.rapide && e.haut) this.decoller();
      const vs = Math.hypot(this.v.x, this.v.z); if (e.tir) this.cap += angle(this.yaw - this.cap) * (1 - Math.exp(-14 * dt)); else if (vs > 0.6) this.cap += angle(Math.atan2(-this.v.x, -this.v.z) - this.cap) * (1 - Math.exp(-12 * dt)); this.foulee = (this.foulee ?? 0) + vs * dt; if (this.foulee > 2.1) { this.foulee = 0; this.son.pas(); }
    } else if (!this.mort) {
      const veutVite = e.rapide && av > -0.2 && this.esq <= 0; if (veutVite && this.mode !== 'rapide') { this.mode = 'rapide'; this.dir.copy(this.v.lengthSq() > 40 ? this.v : f).normalize().lerp(f, 0.6).normalize(); this.vit = Math.max(34, this.v.length()); this.son.turbo(); this.fx.secousse += 0.25; } else if (!veutVite && this.mode === 'rapide') this.mode = 'vol';
      if (this.mode === 'rapide') {
        const vm = (R.rapide + this.bonus.vitesse) * (av > 0.5 ? 1.18 : 1); this.vit = amorti(this.vit, vm, 1.5, dt); const c0 = this.dir.clone(), k = 1 - Math.exp(-3.6 * dt); this.dir.lerp(f, k).normalize(); const lat = V(cy, 0, -sy); this.dir.addScaledVector(lat, dr * dt * 0.9).normalize(); if (e.haut) this.dir.y += dt * 0.9; if (e.bas) this.dir.y -= dt * 0.9; this.dir.normalize(); if (dr) this.yaw -= dr * dt * 0.95;
        const w = angle(Math.atan2(-this.dir.x, -this.dir.z) - Math.atan2(-c0.x, -c0.z)) / Math.max(dt, 1e-3); this.virage = amorti(this.virage, borne(-w * 0.72, -1.25, 1.25), 5, dt); this.v.copy(this.dir).multiplyScalar(this.vit); pouss = 1; this.cap = Math.atan2(-this.dir.x, -this.dir.z);
      } else {
        const vh = R.stationnaire + this.bonus.vitesse * 0.3, vx = (-sy * av + cy * dr) * vh, vz = (-cy * av - sy * dr) * vh, vy = ((e.haut ? 1 : 0) - (e.bas ? 1 : 0)) * R.montee + Math.sin(this.t * 1.9) * 0.35, k = this.v.length() > 36 ? 1.5 : 3.6; this.v.x = amorti(this.v.x, vx, k, dt); this.v.z = amorti(this.v.z, vz, k, dt); this.v.y = amorti(this.v.y, vy, k + 0.6, dt); this.virage = amorti(this.virage, 0, 5, dt); pouss = 0.38 + 0.3 * n + (e.haut ? 0.35 : 0) - (e.bas ? 0.2 : 0); this.cap += angle(this.yaw - this.cap) * (1 - Math.exp(-9 * dt)); this.vit = this.v.length();
      }
    } else { this.v.y -= 24 * dt; this.v.x *= Math.exp(-0.8 * dt); this.v.z *= Math.exp(-0.8 * dt); }
    if (this.esq > 0) { this.esq -= dt; const k = borne(this.esq / 0.42, 0, 1); this.p.addScaledVector(this.dEsq, 74 * k * k * dt); pouss = 1; }
    // bords de la ville : le vent ramène vers le centre
    const bx = Math.abs(this.p.x) - (BORD.x + 330), bz = Math.abs(this.p.z) - (BORD.z + 180); this.dehors = Math.max(bx, bz) > -60; if (bx > 0) this.v.x -= Math.sign(this.p.x) * bx * 1.4 * dt * 10; if (bz > 0) this.v.z -= Math.sign(this.p.z) * bz * 1.4 * dt * 10; if (this.p.y > 460) this.v.y = Math.min(this.v.y, (470 - this.p.y) * 2);
    // déplacement en petits pas pour ne jamais traverser un mur
    const d = this.v.length() * dt, pas = Math.max(1, Math.ceil(d / 0.5)), c = this.centre, debout = this.mode === 'sol' ? 0.95 : 1; let nm = null;
    for (let i = 0; i < pas; i++) { this.p.addScaledVector(this.v, dt / pas); c.set(this.p.x, this.p.y + debout, this.p.z); const q = this.ville.repousse(c, R.rayon); if (q) { nm = q; this.p.x = c.x; this.p.z = c.z; if (Math.abs(q.y) > 0.4) this.p.y = c.y - debout; else this.p.y = Math.max(this.p.y, c.y - debout); const vn = this.v.dot(q); if (vn < 0) { this.heurt = -vn; this.v.addScaledVector(q, -vn); } } }
    const sol = this.ville.appui(this.p.x, this.p.y, this.p.z), auSol = this.p.y <= sol + 0.06;
    if (this.mode === 'sol') { if (this.p.y < sol || (this.v.y <= 0 && this.p.y < sol + 0.45)) { this.p.y = sol; this.v.y = 0; } else if (this.p.y > sol + 2.5 && !this.mort) { this.mode = 'vol'; } }
    else { if (this.p.y < sol) this.p.y = sol; if (this.mort) { if (auSol) { this.v.multiplyScalar(0); } } else if (this.mode === 'vol' && this.p.y < sol + 0.3 && !e.haut && this.v.y <= 0.5 && (sol > -2)) { this.choc = borne(0.45 + (this.heurt ?? 0) * 0.02, 0.45, 1); this.mode = 'sol'; this.v.set(this.v.x * 0.3, 0, this.v.z * 0.3); this.p.y = sol; this.son.atterrit(this.choc); this.fx.secousse += 0.5; this.poussiere(); if (this.ordre?.type === 'atterrir') this.ordre = null; }
      else if (this.mode === 'rapide' && nm) { const h = this.heurt ?? 0; this.dir.copy(this.v).normalize(); if (this.dir.lengthSq() < 0.1) this.dir.copy(nm); if (h > 26) { this.vit *= 0.55; this.son.choc(); this.fx.secousse += 0.7; } this.vit = Math.max(20, this.vit * (1 - 0.6 * dt)); this.fx.etincelles(c.clone().addScaledVector(nm, -R.rayon), 3, { v: 16, dir: nm }); } }
    this.heurt = 0;
    // le souffle soulève l'eau et la poussière
    if (pouss > 0.3 && this.p.y - sol < 9 && Math.random() < dt * 26) { const eau = sol < -2; this.fx.norm.ne(V(this.p.x + (Math.random() - 0.5) * 2, sol + 0.2, this.p.z + (Math.random() - 0.5) * 2), V((Math.random() - 0.5) * 9, eau ? 4 : 1, (Math.random() - 0.5) * 9), { vie: 0.9, t0: 0.4, t1: eau ? 2 : 2.8, g: eau ? 9 : -0.4, frein: 2, c: eau ? [0.7, 0.66, 0.6] : [0.35, 0.31, 0.28], a: 0.35, genre: 3 }); }
    if (this.mode === 'rapide' || this.esq > 0) { this.tr ??= [0, 1, 2].map((i) => this.fx.rub.prend({ c: i < 2 ? [0.25, 1.25, 1.15] : [0.5, 0.95, 0.9], l: i < 2 ? 0.055 : 0.2, vie: 0.42, a: i < 2 ? 0.8 : 0.5 })); } else if (this.tr) { this.tr.forEach((r) => this.fx.rub.lache(r)); this.tr = null; }
    // l'armure
    const lx = this.v.x * Math.cos(this.cap) - this.v.z * Math.sin(this.cap), lz = -this.v.x * Math.sin(this.cap) - this.v.z * Math.cos(this.cap), g = this.a.groupe; g.position.copy(this.p); g.rotation.set(0, this.cap, 0);
    if (this.mode === 'rapide') { const s = Math.asin(borne(this.dir.y, -1, 1)); this.tangage = amorti(this.tangage ?? 0, s, 9, dt); } else this.tangage = amorti(this.tangage ?? 0, 0, 7, dt); g.rotateX(this.tangage); if (this.mode === 'rapide') g.position.addScaledVector(V(0, 1, 0), 0.0);
    this.a.update(dt, { mode: this.mort ? 'mort' : this.mode, vit: Math.hypot(this.v.x, this.v.z), avant: lz / 26, cote: lx / 26, monte: this.v.y / R.montee, poussee: this.mort ? 0 : borne(pouss, 0, 1), virage: this.virage, pose: this.bouclier ? 'garde' : this.pose, choc: this.mode === 'sol' ? this.choc : 0, cible: this.pointVise ?? null, tir: !!e.tir && !this.bouclier, vu: this.son.niveau(), charge: e.missile ? 0.4 : 0 });
    if (this.tr) { this.tr[0] && this.fx.rub.ajoute(this.tr[0], this.a.os.plumeG0.localToWorld(V(0.86, 0, 0))); this.tr[1] && this.fx.rub.ajoute(this.tr[1], this.a.os.plumeD0.localToWorld(V(-0.86, 0, 0))); this.tr[2] && this.fx.rub.ajoute(this.tr[2], this.a.os.bassin.getWorldPosition(V())); }
    c.set(this.p.x, this.p.y + 1, this.p.z); this.fx.bulle.position.copy(c); this.fx.bouclierOn = this.bouclier;
    const o = this.fx.ombre, dh = this.p.y - sol; o.visible = dh < 22 && sol > -2; if (o.visible) { o.position.set(this.p.x, sol + 0.03, this.p.z); o.scale.setScalar(0.62 + dh * 0.09); o.material.uniforms.uA.value = 0.62 * (1 - dh / 22); }
    this.son.moteur(this.mort ? 0 : pouss, this.v.length()); if (mode0 !== this.mode && this.mode === 'vol' && mode0 === 'rapide') this.son.frein();
  }
  poussiere() { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; this.fx.norm.ne(V(this.p.x, this.p.y + 0.15, this.p.z), V(Math.cos(a) * 9, 0.8, Math.sin(a) * 9), { vie: 0.9, t0: 0.4, t1: 2.2, frein: 3.4, c: [0.36, 0.32, 0.29], a: 0.5, genre: 3 }); } }
  soigner(n) { this.coque = Math.min(this.coqueMax, this.coque + n); }
  subir(d, src) {
    if (this.mort || this.invul > 0) return 'evite';
    if (this.bouclier) { this.energie = Math.max(0, this.energie - d * 0.55); this.fx.touchBouclier(src ?? this.centre); this.son.pare(); return 'pare'; }
    d *= this.fragile ?? 1; this.coque -= d; this.invul = 0.12; this.mal = Math.min(1.2, (this.mal ?? 0) + 0.25 + d * 0.025); this.a.u.uTouche.value = 0.5; this.fx.secousse += 0.18 + d * 0.015; this.fx.etincelles(this.centre, 8, { v: 10 }); this.son.touche(d); if (src) this.dernierCoup = { p: src.clone(), t: 1 };
    if (this.coque <= 0) { this.coque = 0; this.mort = true; this.auto = false; this.ordre = null; this.bouclier = false; this.bouclierVoix = false; this.cible = null; if (this.mode === 'sol') this.v.y = 4; this.mode = 'vol'; this.surMort?.(); } return 'touche';
  }

  // ── caméra ──
  cadrer(cam, dt, image) {
    this.camera = cam; const v = this.v.length(), rap = this.mode === 'rapide', sol = this.mode === 'sol', dist = (rap ? 6.4 + 2.2 * borne((v - 40) / 60, 0, 1) : sol ? 4.6 : 6) * (this.cible?.rayon > 6 ? 1.25 : 1); this.camD = amorti(this.camD ?? dist, dist, 3.5, dt);
    const f = this.avantCam(), dr = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), dec = rap ? 0.3 : sol ? 1.05 : 1.55; this.camX = amorti(this.camX ?? dec, dec, 4, dt); const h = sol ? 1.6 : 2;
    const piv = (this.piv ??= this.p.clone()); if (!this.camInit) { piv.copy(this.p); this.camR = this.camD; this.camInit = true; } piv.x = amorti(piv.x, this.p.x, rap ? 22 : 16, dt); piv.y = amorti(piv.y, this.p.y, rap ? 20 : 11, dt); piv.z = amorti(piv.z, this.p.z, rap ? 22 : 16, dt);
    const o = V(piv.x, piv.y + h, piv.z), epaule = o.clone().addScaledVector(dr, this.camX), l1 = this.ville.rayon(o, dr, this.camX + 0.3, 0.25); if (l1) epaule.copy(o).addScaledVector(dr, Math.max(0, l1.d - 0.3));
    const ar = f.clone().negate(), r = this.ville.rayon(epaule, ar, this.camD + 0.4, 0.3), max = r ? Math.max(0.7, r.d - 0.25) : this.camD; this.camR = max < this.camR ? max : amorti(this.camR, max, 5, dt);
    cam.position.copy(epaule).addScaledVector(ar, this.camR); if (rap) cam.position.y += 0.5; const s = this.ville.niveauSol(cam.position.x, cam.position.z) + 0.35; if (cam.position.y < s) cam.position.y = s;
    const se = this.fx.secousse, t = this.t ?? 0; cam.position.x += Math.sin(t * 67) * se * 0.09; cam.position.y += Math.sin(t * 83 + 1.3) * se * 0.08;
    this.roulis = amorti(this.roulis, rap ? -this.virage * 0.2 : 0, 5, dt); cam.rotation.set(this.pitch + Math.sin(t * 71) * se * 0.004, this.yaw, this.roulis + Math.sin(t * 59) * se * 0.006, 'YXZ');
    const fov = 62 + (rap ? 18 * borne((v - 30) / 60, 0, 1) : 0) + (this.esq > 0 ? 5 : 0); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = amorti(cam.fov, fov, 4.5, dt); cam.updateProjectionMatrix(); }
    this.a.groupe.visible = this.camR > 1.15; this.mal = Math.max(0, (this.mal ?? 0) - dt * 1.6); image.u.uVitesse.value = amorti(image.u.uVitesse.value, rap ? borne((v - 45) / 45, 0, 1) : 0, 5, dt); image.u.uChoc.value = borne(se * 0.7, 0, 1); image.u.uMal.value = this.mal + (this.coque < this.coqueMax * 0.28 && !this.mort ? 0.35 + 0.15 * Math.sin(t * 5) : 0);
  }
}
void HAUT; void mele; void THREE;
