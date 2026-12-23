// Étincelles, fumée, feu, traînées, éclairs, onde du Larsen, bouclier. Les particules vivent sur la carte graphique : on n'envoie que leur naissance.
import * as THREE from 'three';
import { V, amorti, borne } from './outils.js';

const N = 3072, rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const HASARD = 'float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n21(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }';

class Particules {
  constructor(scene, additif) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    this.a = ['a0', 'a1', 'a2', 'a3', 'a4'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }); for (let i = 0; i < N; i++) this.a[0].array[i * 4 + 3] = -999;
    this.i = 0; this.sale = false; this.u = { uT: { value: 0 }, uH: { value: 700 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), fog: !additif, transparent: true, depthWrite: false, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `${additif ? '' : '#include <fog_pars_vertex>'}
        attribute vec4 a0, a1, a2, a3, a4; uniform float uT; varying vec2 vP; varying vec4 vC; varying float vK, vA, vG;
        void main(){
          float t = uT - a0.w, k = t / max(a1.w, .001); vA = k; vK = a4.x; vG = a4.z; vC = a3; vP = position.xy;
          if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); ${additif ? '' : 'vFogDepth = 0.; vFogDir = vec3(0.);'} return; }
          float dr = max(a2.w, .001), f = (1. - exp(-dr * t)) / dr; vec3 p = a0.xyz + a1.xyz * f + vec3(0., -.5 * a2.z * t * t, 0.);
          float s = mix(a2.x, a2.y, a4.x > 1.5 ? 1. - pow(1. - k, 2.5) : k); vec4 mvPosition = viewMatrix * vec4(p, 1.);
          vec2 q = position.xy;
          if (a4.x > .5 && a4.x < 1.5) { vec3 v = mat3(viewMatrix) * (a1.xyz * exp(-dr * t) + vec3(0., -a2.z * t, 0.)); float l = length(v.xy); vec2 d = l > .01 ? v.xy / l : vec2(0., 1.); float lg = 1. + min(l * .045 / max(s, .01), 14.); mvPosition.xy += d * q.y * s * lg + vec2(-d.y, d.x) * q.x * s; }
          else { float r = a4.z * 6.283 + a4.y * t; mvPosition.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * q * s; }
          gl_Position = projectionMatrix * mvPosition;
          ${additif ? '' : '#include <fog_vertex>'}
        }`,
      fragmentShader: `${additif ? '' : '#include <fog_pars_fragment>'}
        varying vec2 vP; varying vec4 vC; varying float vK, vA, vG; ${HASARD}
        void main(){
          float r = length(vP), a; vec3 c = vC.rgb;
          if (vK < .5) { a = pow(max(0., 1. - r), 2.2) * (1. - vA); }                         // lueur
          else if (vK < 1.5) { a = (1. - vP.x * vP.x) * (1. - vP.y * vP.y) * (1. - vA * vA); c = mix(c, vec3(3.), .4 * (1. - vA)); } // étincelle
          else if (vK < 2.5) { // boule de feu qui devient fumée
            vec2 q = vP * 1.6 + vG * 37.; float n = n21(q * 1.3 + vA) * .6 + n21(q * 3.1 - vA * 2.) * .3 + n21(q * 7.) * .16; float m = (1. - smoothstep(.25, 1., r + (n - .5) * 1.1));
            a = m * (1. - smoothstep(.55, 1., vA)); float ch = max(0., (1. - vA * 1.9) * m - (1. - n) * .55); c = mix(vC.rgb * (.35 + .9 * n) , vec3(7., 2.1, .35), smoothstep(0., .35, ch)); c = mix(c, vec3(11., 7., 3.), smoothstep(.32, .75, ch));
          } else if (vK < 3.5) { vec2 q = vP * 1.4 + vG * 53.; float n = n21(q * 1.2) * .6 + n21(q * 3. + vA) * .4; a = (1. - smoothstep(.1, 1., r + (n - .5) * .9)) * (1. - vA) * min(1., vA * 9.); c *= .7 + .6 * n; } // fumée
          else { float w = abs(r - .86); a = (1. - smoothstep(0., .14, w)) * (1. - vA) * step(r, 1.); }  // anneau
          a *= vC.a; if (a < .004) discard;
          gl_FragColor = ${additif ? 'vec4(c * a, 1.)' : 'vec4(c, a)'};
          ${additif ? '' : '#include <fog_fragment>'}
        }` })); Object.assign(this.m.material.uniforms, this.u);
    this.m.frustumCulled = false; this.m.renderOrder = additif ? 8 : 6; scene.add(this.m);
  }
  /** genre : 0 lueur, 1 étincelle, 2 feu puis fumée, 3 fumée, 4 anneau */
  ne(p, v, { vie = 1, t0 = 1, t1 = 1, g = 0, frein = 0.5, c = [1, 1, 1], a = 1, genre = 0, tourne = 0, retard = 0 } = {}) {
    const i = this.i * 4, A = this.a; this.i = (this.i + 1) % N;
    A[0].array.set([p.x, p.y, p.z, this.u.uT.value + retard], i); A[1].array.set([v.x, v.y, v.z, vie], i); A[2].array.set([t0, t1, g, frein], i); A[3].array.set([c[0], c[1], c[2], a], i); A[4].array.set([genre, tourne, Math.random(), 0], i); this.sale = true;
  }
  update(dt) { this.u.uT.value += dt; if (this.sale) { for (const b of this.a) b.needsUpdate = true; this.sale = false; } }
}

const NR = 72, NP = 26;
class Rubans {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), nv = NR * NP * 2; this.pos = new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage); this.col = new THREE.BufferAttribute(new Float32Array(nv * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const ix = [], cote = new Float32Array(nv); for (let r = 0; r < NR; r++) for (let i = 0; i < NP; i++) { const a = (r * NP + i) * 2; cote[a] = -1; cote[a + 1] = 1; if (i < NP - 1) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', this.pos); g.setAttribute('aC', this.col); g.setAttribute('aS', new THREE.BufferAttribute(cote, 1)); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aC; attribute float aS; varying vec4 vC; varying float vS; void main(){ vC = aC; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec4 vC; varying float vS; void main(){ float a = 1. - abs(vS); gl_FragColor = vec4(vC.rgb * vC.a * (a * a + pow(max(a, 0.), 6.) * 1.5), 1.); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m); this.l = Array.from({ length: NR }, (_, i) => ({ i, libre: true, pts: [] })); this.oeil = V();
  }
  /** Traînée vivante : on lui ajoute des points tant que sa source existe. */
  prend({ c = [1, 1, 1], l = 0.3, vie = 0.5, a = 1 } = {}) { const r = this.l.find((x) => x.libre); if (!r) return null; Object.assign(r, { libre: false, pts: [], c, l, vie, a, fin: false, fixe: false, age: 0 }); return r; }
  ajoute(r, p) { if (!r || r.libre) return; const d = r.pts[0]; if (d && d.p.distanceToSquared(p) < 0.02) { d.p.copy(p); return; } r.pts.unshift({ p: p.clone(), t: 0 }); if (r.pts.length > NP) r.pts.pop(); }
  lache(r) { if (r) r.fin = true; }
  /** Éclair instantané d'un point à un autre. */
  eclair(a, b, { c = [0.6, 2.6, 2.4], l = 0.25, vie = 0.22, desordre = 0.08 } = {}) {
    const r = this.prend({ c, l, vie }); if (!r) return; const d = a.distanceTo(b), n = 14; r.fixe = true; r.fin = true;
    for (let i = 0; i <= n; i++) { const k = i / n, p = a.clone().lerp(b, k), e = Math.sin(k * Math.PI) * d * desordre; p.x += rnd(-e, e); p.y += rnd(-e, e); p.z += rnd(-e, e); r.pts.push({ p, t: 0 }); }
  }
  update(dt, cam) {
    const P = this.pos.array, C = this.col.array, d = V(), v = V(), s = V(); this.oeil.copy(cam.position);
    for (const r of this.l) {
      const o = r.i * NP * 2; if (r.libre) continue; r.age += dt; for (const q of r.pts) q.t += dt;
      if (!r.fixe) while (r.pts.length && r.pts[r.pts.length - 1].t > r.vie) r.pts.pop();
      if ((r.fin && !r.pts.length) || (r.fixe && r.age > r.vie)) { r.libre = true; for (let i = 0; i < NP * 2; i++) C[(o + i) * 4 + 3] = 0; continue; }
      const n = r.pts.length;
      for (let i = 0; i < NP; i++) {
        const q = r.pts[Math.min(i, n - 1)], j = (o + i * 2) * 3, k = (o + i * 2) * 4; if (!q || n < 2) { C[k + 3] = C[k + 7] = 0; continue; }
        const av = r.pts[Math.max(0, Math.min(i, n - 1) - 1)].p, ap = r.pts[Math.min(n - 1, i + 1)].p; d.subVectors(av, ap); v.subVectors(q.p, this.oeil); s.crossVectors(d, v).normalize();
        const kv = r.fixe ? 1 - r.age / r.vie : 1 - q.t / r.vie, w = r.l * (r.fixe ? 0.5 + 0.5 * kv : 0.25 + 0.75 * kv), al = i >= n ? 0 : r.a * kv * (r.fixe ? 1 : kv);
        P[j] = q.p.x - s.x * w; P[j + 1] = q.p.y - s.y * w; P[j + 2] = q.p.z - s.z * w; P[j + 3] = q.p.x + s.x * w; P[j + 4] = q.p.y + s.y * w; P[j + 5] = q.p.z + s.z * w;
        C[k] = C[k + 4] = r.c[0]; C[k + 1] = C[k + 5] = r.c[1]; C[k + 2] = C[k + 6] = r.c[2]; C[k + 3] = C[k + 7] = al;
      }
    }
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}

/** Tirs : ellipsoïdes lumineux en série. */
export class Traits {
  constructor(scene, n, rayon, long) { this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6).scale(rayon, rayon, long), new THREE.MeshBasicMaterial({ color: 0xffffff }), n); this.m.setColorAt(0, new THREE.Color()); this.m.frustumCulled = false; this.m.count = 0; this.n = n; scene.add(this.m); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.Z = V(0, 0, 1); this.U = V(1, 1, 1); this.d = V(); }
  debut() { this.k = 0; }
  pose(p, v, c, e = 1) { if (this.k >= this.n) return; this.Q.setFromUnitVectors(this.Z, this.d.copy(v).normalize()); this.M.compose(p, this.Q, this.U.setScalar(e)); this.m.setMatrixAt(this.k, this.M); this.m.setColorAt(this.k++, c); }
  fin() { this.m.count = this.k; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
}

export class Fx {
  constructor(scene, q) {
    this.scene = scene; this.q = q; this.add = new Particules(scene, true); this.norm = new Particules(scene, false); this.rub = new Rubans(scene); this.secousse = 0; this.t = 0;
    this.lampes = [0, 1].map(() => { const l = new THREE.PointLight(0xffaa66, 0, 90, 1.6); scene.add(l); return l; }); this.il = 0;
    // onde du Larsen : anneaux qui filent droit devant
    this.uL = { uK: { value: 0 } }; const ml = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.uL, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; uniform float uK; void main(){ float y = vUv.y, a = 0.; for (int i = 0; i < 4; i++) { float c = uK * 1.35 - float(i) * .11; a += (1. - smoothstep(0., .05, abs(y - c))) * (1. - float(i) * .2); } a *= .55 + .45 * sin(vUv.x * 188. + y * 60. - uK * 40.); a *= 1. - uK; vec3 c = mix(vec3(.3, 2.6, 2.3), vec3(3., 1.1, .35), y); gl_FragColor = vec4(c * a * 1.5, 1.); }' });
    this.cone = new THREE.Mesh(new THREE.CylinderGeometry(30, 0.6, 62, 48, 24, true).translate(0, 31, 0).rotateX(-Math.PI / 2), ml); this.cone.visible = false; this.cone.frustumCulled = false; scene.add(this.cone); this.kL = 2;
    // bouclier : coque d'hexagones, ondes à chaque impact
    this.uB = { uT: { value: 0 }, uA: { value: 0 }, uI: { value: V(0, 1, 0) }, uK: { value: 1 } };
    this.bulle = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.uB, vertexShader: 'varying vec3 vN, vV, vP; void main(){ vP = normalize(position); vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN, vV, vP; uniform float uT, uA, uK; uniform vec3 uI; float hex(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x), 2.) * .5; p = abs(fract(p) - .5); return abs(max(p.x * 1.5 + p.y, p.y * 2.) - 1.); } void main(){ float f = pow(clamp(1. - abs(dot(normalize(vN), normalize(vV))), 0., 1.), 2.4); vec2 q = vec2(atan(vP.z, vP.x) * 3.2, asin(clamp(vP.y, -1., 1.)) * 4.6); float h = (1. - smoothstep(.0, .09, hex(q))); float d = acos(clamp(dot(vP, uI), -1., 1.)), w = (1. - smoothstep(0., .35, abs(d - uK * 3.4))) * (1. - uK); float o = .5 + .5 * sin(d * 9. - uT * 6.); float a = f * .85 + h * (.10 + .10 * o + w * 1.6) + w * .5; gl_FragColor = vec4(vec3(.25, 1.5, 1.4) * a * uA, 1.); }' })); this.bulle.visible = false; this.bulle.renderOrder = 9; scene.add(this.bulle);
    // ombre de contact et anneau de visée au sol
    this.ombre = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0.5 } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vP; uniform float uA; void main(){ gl_FragColor = vec4(0., 0., 0., uA * pow(max(0., 1. - length(vP)), 1.5)); }', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.ombre.renderOrder = 1; scene.add(this.ombre);
  }
  lampe(p, c, i, vie) { const l = this.lampes[this.il = (this.il + 1) % 2]; l.position.copy(p); l.color.setRGB(...c); l.userData = { i, vie, t: 0 }; }
  etincelles(p, n, { c = [3, 1.6, 0.5], v = 14, t = 0.06, vie = 0.6, dir = null, g = 14 } = {}) { const d = V(); for (let i = 0; i < n; i++) { d.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); if (dir) d.addScaledVector(dir, 1.1).normalize(); this.add.ne(p, d.multiplyScalar(v * rnd(0.3, 1.2)), { vie: vie * rnd(0.5, 1.3), t0: t, t1: t * 0.4, g, frein: 1.4, c, genre: 1 }); } }
  impact(p, n, c = [0.9, 3.2, 2.9], k = 1) { this.add.ne(p, V(), { vie: 0.16, t0: 1.1 * k, t1: 0.5 * k, c }); this.etincelles(p, 7, { c, v: 12, t: 0.045, vie: 0.35, dir: n }); }
  explosion(p, s = 1, { c = null, son = true, fumee = true } = {}) {
    const f = c ?? [1, 1, 1], n = Math.round(5 + 4 * s), O = V();
    this.add.ne(p, O, { vie: 0.2, t0: 4.2 * s, t1: 6.4 * s, c: c ? c.map((x) => x * 1.7) : [3.8, 2.1, 0.85] }); this.add.ne(p, O, { vie: 0.42, t0: 1 * s, t1: 8.5 * s, c: c ?? [1.5, 0.85, 0.42], genre: 4, a: 0.8 });
    for (let i = 0; i < n; i++) { const d = V(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).normalize(); this.norm.ne(p.clone().addScaledVector(d, rnd(0.2, 0.9) * s), d.multiplyScalar(rnd(2, 8) * s), { vie: rnd(0.7, 1.5) * (0.7 + 0.3 * s), t0: 1.1 * s, t1: rnd(2.6, 4.4) * s, frein: 2.6, g: -1.4, c: [0.1, 0.085, 0.09], a: 0.94, genre: 2, tourne: rnd(-0.8, 0.8), retard: rnd(0, 0.07) }); }
    if (fumee && s > 0.7) for (let i = 0; i < 3 * s; i++) this.norm.ne(p, V(rnd(-3, 3) * s, rnd(1, 5) * s, rnd(-3, 3) * s), { vie: rnd(1.6, 3), t0: 1.6 * s, t1: 6 * s, frein: 1.5, g: -0.6, c: [0.12, 0.105, 0.11], a: 0.5, genre: 3, tourne: rnd(-0.4, 0.4), retard: 0.12 });
    this.etincelles(p, Math.round(16 * s), { c: c ? c.map((x) => x * 1.6) : [4, 1.9, 0.5], v: 24 * Math.sqrt(s), t: 0.09 * Math.sqrt(s), vie: 0.9 }); this.lampe(p, c ? f : [1, 0.6, 0.28], 900 * s * s, 0.4);
    const d = p.distanceTo(this.rub.oeil); this.secousse = Math.min(1.6, this.secousse + (s * 1.1) / (1 + d * 0.05)); if (son) this.son?.explosion(s, d);
  }
  /** Mort d'un insecte : ichor lumineux et éclats de carapace. */
  eclate(p, s = 1) { this.explosion(p, s, {}); for (let i = 0; i < 12 * s; i++) { const d = V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(4, 15) * Math.sqrt(s)); this.norm.ne(p, d, { vie: rnd(0.7, 1.5), t0: rnd(0.08, 0.3) * s, t1: 0.05, g: 20, frein: 0.6, c: [0.09, 0.05, 0.12], a: 1, genre: 1 }); this.add.ne(p, d.multiplyScalar(0.8), { vie: rnd(0.4, 1), t0: 0.24 * s, t1: 0.1, g: 16, c: [2.2, 0.25, 1.1], genre: 0 }); } }
  larsen(p, dir) { this.cone.position.copy(p); this.cone.lookAt(p.clone().sub(dir)); this.kL = 0; this.cone.visible = true; this.lampe(p, [0.4, 1, 0.9], 520, 0.4); this.secousse = Math.min(1.8, this.secousse + 0.7); }
  touchBouclier(p) { this.uB.uI.value.copy(p).sub(this.bulle.position).normalize(); this.uB.uK.value = 0; }
  update(dt, cam) {
    this.t += dt; this.add.update(dt); this.norm.update(dt); this.rub.update(dt, cam); this.secousse *= Math.exp(-5.5 * dt);
    for (const l of this.lampes) { const u = l.userData; if (!u.vie) continue; u.t += dt; const k = 1 - u.t / u.vie; l.intensity = k > 0 ? u.i * k * k : 0; if (k <= 0) u.vie = 0; }
    if (this.kL < 1) { this.kL += dt * 1.5; this.uL.uK.value = borne(this.kL, 0, 1); if (this.kL >= 1) this.cone.visible = false; }
    this.uB.uT.value = this.t; this.uB.uK.value = Math.min(1, this.uB.uK.value + dt * 2.2); this.uB.uA.value = amorti(this.uB.uA.value, this.bouclierOn ? 1 : 0, 12, dt); this.bulle.visible = this.uB.uA.value > 0.01; this.bulle.scale.setScalar(0.85 + 0.15 * this.uB.uA.value);
  }
}
