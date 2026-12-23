// Les armes de l'armure : canons des diapasons, missiles à tête chercheuse, et le Larsen.
import * as THREE from 'three';
import { V, borne } from './outils.js';
import { Traits } from './fx.js';

const rnd = (a, b) => a + Math.random() * (b - a), TURQUOISE = new THREE.Color(0.7, 4.6, 4.1);
export class Armes {
  constructor(scene, ville, essaim, fx, son) {
    this.ville = ville; this.E = essaim; this.fx = fx; this.son = son; this.tirs = []; this.missiles = []; this.tr = new Traits(scene, 90, 0.075, 1.5); this.t = 0; this.cd = 0; this.main = 'D'; this.verrous = []; this.file = []; this.tenu = 0;
    const g = new THREE.CapsuleGeometry(0.075, 0.42, 4, 8).rotateX(Math.PI / 2); this.mM = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xe9ddc8, roughness: 0.35, metalness: 0.4 }), 48); this.mM.frustumCulled = false; this.mM.count = 0; scene.add(this.mM); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion();
  }
  vide() { this.tirs = []; this.missiles.forEach((m) => this.fx.rub.lache(m.r)); this.missiles = []; this.file = []; this.verrous = []; }
  /** Première zone vulnérable touchée par un segment. */
  touche(o, d, l, marge = 0) { let r = null; for (const b of this.E.l) { if (b.mort) continue; const w0 = V().subVectors(b.p, o), k0 = borne(w0.dot(d), 0, l), R = b.rayon * 2 + 4; if (w0.addScaledVector(d, -k0).lengthSq() > R * R) continue; for (const z of b.zones()) { const w = V().subVectors(z[0], o), t = w.dot(d), q = w.lengthSq() - t * t, rr = (z[1] + marge) ** 2; if (q > rr) continue; const e = t - Math.sqrt(rr - q); if (e < l && e > -z[1] * 2 && (!r || e < r.d)) r = { d: Math.max(0, e), b, m: z[2], zone: z[3] }; } } return r; }
  /** Où regarde le réticule, avec une aide légère vers la cible la plus proche du centre. */
  viser(J, cam) {
    const o = cam.position, d = J.avantCam(V()), s = V().subVectors(J.centre, o).dot(d); let best = null, bs = 0.9965; for (const b of this.E.l) { if (b.mort) continue; for (const z of b.zones()) { if (z[2] < 0.4) continue; const w = V().subVectors(z[0], o), l = w.length(); if (l > 260 || w.dot(d) < s) continue; const c = w.dot(d) / l + (b === J.cible ? 0.006 : 0) + Math.min(0.02, (z[1] / l) ** 2 * 0.5); if (c > bs) { bs = c; best = { b, p: z[0] }; } } }
    this.sous = best?.b ?? null; if (best) { const t = best.p.distanceTo(J.centre) / 250, v = best.b.type === 'cocon' ? V() : best.b.v; return best.p.clone().addScaledVector(v, t); }
    const debut = o.clone().addScaledVector(d, Math.max(0, s) + 1), r = this.ville.rayon(debut, d, 420); return debut.addScaledVector(d, r ? r.d : 420);
  }
  salve(J, n, cibles) { // n missiles répartis sur les cibles
    n = Math.min(n, Math.floor(J.missiles)); if (n <= 0) { this.son.vide(); return 0; } J.missiles -= n; for (let i = 0; i < n; i++) this.file.push({ t: i * 0.075, c: cibles.length ? cibles[i % cibles.length] : null, s: i % 2 ? 1 : -1 }); return n;
  }
  /** Les ennemis à portée, du plus central au plus écarté. */
  cibles(J, port = 230, cos = -1) { const d = J.avantCam(V()); return this.E.l.filter((b) => !b.mort && b.p.distanceTo(J.centre) < port).map((b) => ({ b, k: V().subVectors(b.p, J.centre).normalize().dot(d) - b.p.distanceTo(J.centre) / 500 })).filter((x) => x.k > cos).sort((a, b) => b.k - a.k).map((x) => x.b); }
  larsen(J) {
    if (J.larsenT > 0 || J.mort) { this.son.vide(); return false; } J.larsenT = J.larsenMax; J.pose = 'larsen'; J.poseT = 0.55; const o = J.centre.clone(), d = J.avantCam(V()), port = 62, cos = Math.cos(0.5); this.fx.larsen(o.clone().addScaledVector(d, 1), d); this.son.larsen(); this.E.efface(o, d, port + 14, cos - 0.12); let n = 0;
    for (const b of [...this.E.l]) { if (b.mort) continue; let k = null; for (const z of b.zones()) { const w = V().subVectors(z[0], o), l = w.length(); if (l < port + z[1] && (w.dot(d) / l > cos || l < 7) && z[2] >= 0.4) (k ??= []).push(z); } if (!k) continue; n++; for (const z of k.slice(0, 3)) this.E.blesse(b, (105 * (1 + J.bonus.degats) * z[2]) / Math.min(k.length, 3) * (b.type === 'bourdon' ? 1.6 : 1), z[0], z[3]); b.etourdi = Math.max(b.etourdi, b.type === 'bourdon' ? 0.6 : 2.2); if (b.v && b.type !== 'cocon' && b.type !== 'bourdon') b.v.addScaledVector(d, b.type === 'raie' ? 4 : 30); }
    this.image && this.image.u.uOnde.value.set(0.5, 0.5, 0, 1); return n;
  }
  update(dt, e, J, cam) {
    this.t += dt; this.cd -= dt; const P = J.pointVise = this.viser(J, cam); J.stats.tires += 0;
    if (e.tir && this.cd <= 0 && !J.mort && !J.bouclier && J.poseT <= 0) { this.cd = 0.105 / (1 + J.bonus.cadence); this.main = this.main === 'G' ? 'D' : 'G'; const o = J.a.canon(this.main, V()), d = V().subVectors(P, o).normalize(); if (d.dot(J.avant) < 0.1) d.copy(J.avant); this.tirs.push({ p: o.clone(), v: d.multiplyScalar(250).addScaledVector(J.v, 0.4), t: 1.5 }); J.a.recul[this.main] = 1; this.fx.add.ne(o, J.v.clone(), { vie: 0.07, t0: 0.42, t1: 0.7, c: [0.7, 3, 2.7] }); this.son.canon(); J.stats.tires++; }
    this.tr.debut(); this.tirs = this.tirs.filter((q) => { q.t -= dt; if (q.t <= 0) return false; const l = q.v.length() * dt, d = q.v.clone().normalize(), m = this.ville.rayon(q.p, d, l), z = this.touche(q.p, d, m ? m.d : l, 0.25); if (z) { const p = q.p.clone().addScaledVector(d, z.d); this.fx.impact(p, d.clone().negate(), z.m < 0.4 ? [0.8, 0.8, 0.9] : [0.9, 3.2, 2.9]); this.E.blesse(z.b, 9 * (1 + J.bonus.degats) * z.m, p, z.zone); this.son.impact(z.m); J.stats.touches++; this.surTouche?.(z.b, z.m); return false; } if (m) { this.fx.impact(q.p.clone().addScaledVector(d, m.d), m.n, [1.6, 2, 1.8]); return false; } q.p.addScaledVector(q.v, dt); this.tr.pose(q.p, q.v, TURQUOISE); return true; }); this.tr.fin();
    // missiles : maintenir pour verrouiller, relâcher pour lancer
    this.verrous = this.verrous.filter((b) => !b.mort); if (e.missile && !J.mort) { this.tenu += dt; this.tv = (this.tv ?? 0) - dt; const max = Math.min(8, Math.floor(J.missiles)); if (this.tv <= 0 && this.verrous.length < max) { const l = this.cibles(J, 230, 0.55), nb = (b) => this.verrous.filter((x) => x === b).length, cap = (b) => Math.ceil(b.pv / 60), c = l.filter((b) => nb(b) < cap(b)).sort((a, b) => nb(a) - nb(b))[0]; if (c) { this.verrous.push(c); this.son.verrou(this.verrous.length); this.tv = 0.13; } else this.tv = 0.1; } }
    else if (this.tenu > 0) { const c = this.verrous.length ? this.verrous : this.cibles(J, 230, 0.75).slice(0, 1); this.salve(J, Math.max(1, this.verrous.length), c); this.tenu = 0; this.verrous = []; }
    this.file = this.file.filter((f) => { f.t -= dt; if (f.t > 0) return true; const o = J.a.os.torse.localToWorld(V(f.s * 0.13, 0.5, -0.2)), lat = V(Math.cos(J.yaw), 0, -Math.sin(J.yaw)); this.missiles.push({ p: o, v: V(0, 13, 0).addScaledVector(lat, f.s * rnd(4, 12)).addScaledVector(J.avant, 10).addScaledVector(J.v, 0.8), t: 0, c: f.c?.mort ? null : f.c, but: P.clone(), r: this.fx.rub.prend({ c: [2.6, 1.3, 0.5], l: 0.16, vie: 0.4 }), g: Math.random() * 9 }); this.son.missile(); return false; });
    let k = 0; const Z = V(0, 0, 1), U = V(1, 1, 1);
    this.missiles = this.missiles.filter((m) => {
      m.t += dt; if (m.c?.mort) m.c = this.E.l.filter((b) => !b.mort).sort((a, b) => a.p.distanceToSquared(m.p) - b.p.distanceToSquared(m.p))[0] ?? null; let but = m.but; if (m.c) { if (m.c.type === 'bourdon' || m.c.type === 'raie') { const z = m.c.zones().filter((x) => x[2] >= 0.4); m.iz ??= Math.floor(Math.random() * z.length); but = z[m.iz % z.length][0]; } else but = m.c.p; }
      const w = V().subVectors(but, m.p), D = w.length(), vm = Math.min(120, 34 + m.t * 95); if (m.t > 0.16) { w.normalize().addScaledVector(V(Math.sin(m.t * 9 + m.g), Math.cos(m.t * 8 + m.g * 2), Math.sin(m.t * 7 + m.g * 3)), D > 14 ? 0.2 : 0).normalize().multiplyScalar(vm); m.v.lerp(w, 1 - Math.exp(-(3 + m.t * 7) * dt)); const r = !m.c || D > 20 ? this.ville.rayon(m.p, m.v.clone().normalize(), 26, 0.4) : null; if (r && m.t < 3 && r.d < D - 3) m.v.addScaledVector(r.n, 190 * dt).add(V(0, 150 * dt, 0)); }
      const l = m.v.length() * dt, d = m.v.clone().normalize(), mur = this.ville.rayon(m.p, d, l), z = this.touche(m.p, d, mur ? mur.d : l, 0.6); if (z || mur || m.t > 6 || (!m.c && D < 2)) { m.p.addScaledVector(d, z ? z.d : mur ? mur.d : 0); this.boum(m.p, J, z); this.fx.rub.lache(m.r); return false; }
      m.p.addScaledVector(m.v, dt); this.fx.rub.ajoute(m.r, m.p); m.f = (m.f ?? 0) - dt; if (m.f <= 0) { m.f = 0.028; this.fx.norm.ne(m.p, V(rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1)), { vie: 0.95, t0: 0.16, t1: 1.15, c: [0.62, 0.58, 0.55], a: 0.42, genre: 3 }); } this.fx.add.ne(m.p, m.v.clone().multiplyScalar(0.7), { vie: 0.05, t0: 0.5, t1: 0.3, c: [3.4, 1.8, 0.7] }); if (k < 48) { this.Q.setFromUnitVectors(Z, d); this.mM.setMatrixAt(k++, this.M.compose(m.p, this.Q, U)); } return true;
    }); this.mM.count = k; this.mM.instanceMatrix.needsUpdate = true;
    const o = this.image?.u.uOnde.value; if (o && o.z >= 0) { o.z += dt * 1.5; o.w = Math.max(0, 1 - o.z); if (o.z > 1) o.z = -1; }
  }
  boum(p, J, z) { this.fx.explosion(p, 1.15); const k = 1 + J.bonus.degats; for (const b of [...this.E.l]) { if (b.mort) continue; if (z && b === z.b) { this.E.blesse(b, 62 * k * Math.max(z.m, 0.4), p, z.zone); this.surTouche?.(b, 1); continue; } const d = b.p.distanceTo(p) - b.rayon; if (d < 6 && b.type !== 'bourdon') this.E.blesse(b, 30 * k * (1 - Math.max(0, d) / 7), p); } }
}
