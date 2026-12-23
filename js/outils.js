// Petite boîte à outils : hasard reproductible, amortis, et de quoi sculpter des formes en code.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const mele = (a, b, t) => a + (b - a) * t;
export const amorti = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const pas = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Générateur reproductible : la ville est la même à chaque partie. */
export function creeAlea(graine) {
  let s = (Math.abs(graine | 0) % 2147483646) + 1;
  const f = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  f.entre = (a, b) => a + (b - a) * f();
  f.parmi = (l) => l[Math.floor(f() * l.length)];
  f.chance = (p) => f() < p;
  return f;
}

/**
 * Volume par sections : chaque section est une superellipse posée à la hauteur y.
 * a : demi-largeur, b : demi-profondeur (ou bv devant, br derrière), e : exposant (2 rond, 4 presque carré).
 */
export function loft(sections, { n = 22, lisse = 0, bouts = true } = {}) {
  let S = sections.map((s) => ({ x: 0, z: 0, e: 2.4, bv: s.b, br: s.b, ...s }));
  if (lisse > 0) {
    const cles = ['y', 'x', 'z', 'e', 'a', 'bv', 'br'], R = [];
    for (let i = 0; i < S.length - 1; i++) {
      const p0 = S[Math.max(0, i - 1)], p1 = S[i], p2 = S[i + 1], p3 = S[Math.min(S.length - 1, i + 2)];
      for (let k = 0; k <= lisse; k++) {
        const t = k / (lisse + 1), o = {};
        for (const c of cles) o[c] = 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
        o.a = Math.max(o.a, 1e-4); R.push(o);
      }
    }
    R.push(S[S.length - 1]); S = R;
  }
  const pos = [], idx = [];
  for (const s of S) for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), k = 2 / s.e;
    pos.push(s.x + s.a * Math.sign(c) * Math.abs(c) ** k, s.y, s.z + (q > 0 ? s.bv : s.br) * Math.sign(q) * Math.abs(q) ** k);
  }
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  if (bouts) for (const [j, sens] of [[0, 1], [S.length - 1, -1]]) {
    const s = S[j], m = pos.length / 3; pos.push(s.x, s.y, s.z);
    for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; if (sens > 0) idx.push(m, a, b); else idx.push(m, b, a); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  // l'ordre des sections peut monter ou descendre : on garde les faces vers l'extérieur
  if (S[S.length - 1].y < S[0].y) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } }
  return g;
}

/** Plaque biseautée découpée dans un contour [[x,y],...], épaisse de e, centrée en z. */
export function plaque(contour, e = 0.03, biseau = 0.008, courbe = 0) {
  const s = new THREE.Shape(contour.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, e - 2 * biseau), bevelEnabled: biseau > 0, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -e / 2);
  if (courbe) bomber(g, courbe);
  return g;
}
/** Courbe une pièce autour d'un axe vertical : rayon r en mètres. */
export function bomber(g, r) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), t = x / r; p.setX(i, Math.sin(t) * (r + z)); p.setZ(i, Math.cos(t) * (r + z) - r); }
  return g;
}
export const boite = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cyl = (a, b, h, n = 18, ouvert = false) => new THREE.CylinderGeometry(a, b, h, n, 1, ouvert);
export const boule = (r, n = 18, m = 12) => new THREE.SphereGeometry(r, n, m);

/** Place une pièce : p position, r rotation (radians, ordre XYZ), s échelle. */
export function poser(g, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const e = typeof s === 'number' ? [s, s, s] : s;
  const m = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...e));
  g.applyMatrix4(m);
  if (e[0] * e[1] * e[2] < 0) { const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position; for (let i = 0; i < a.count; i += 3) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); } n.deleteAttribute('normal'); return n; }
  return g;
}

const coul = new THREE.Color();
/** Donne à une pièce sa couleur et sa matière. m = [couleur, rugosité, métal, émission, canal lumineux]. */
export function peindre(g, m, pli = 0.6) {
  let o = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(o.attributes)) if (k !== 'position') o.deleteAttribute(k);
  if (o === g) o = g.clone();
  o = toCreasedNormals(o, pli);
  const n = o.attributes.position.count, c = new Float32Array(n * 3), q = new Float32Array(n * 4);
  coul.set(m[0]);
  for (let i = 0; i < n; i++) { c[i * 3] = coul.r; c[i * 3 + 1] = coul.g; c[i * 3 + 2] = coul.b; q[i * 4] = m[1]; q[i * 4 + 1] = m[2]; q[i * 4 + 2] = m[3] ?? 0; q[i * 4 + 3] = m[4] ?? 0; }
  o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setAttribute('aPbr', new THREE.BufferAttribute(q, 4));
  return o;
}
export const assembler = (l) => mergeGeometries(l.flat(9), false);
/** Copie en miroir gauche-droite, avec sa peinture. */
export function miroir(g) {
  const o = g.clone(), p = o.attributes.position, n = o.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (const a of Object.values(o.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.array[i * a.itemSize + k]; a.array[i * a.itemSize + k] = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = t; }
  return o;
}

/**
 * Matière unique pour tout ce qui est sculpté : rugosité, métal et lumière viennent des sommets.
 * uCanaux règle l'intensité de quatre familles de lumières (tuyères, visière, canons, divers), uVu le vumètre.
 */
export function matierePeinte(options = {}, { bruit = 1, lisere = null } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...options });
  const u = m.userData.u = { uCanaux: { value: new THREE.Vector4(1, 1, 1, 1) }, uVu: { value: 0 }, uTouche: { value: 0 }, uLisere: { value: new THREE.Color(lisere ?? 0) }, uBruit: { value: bruit } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPbr; varying vec4 vPbr; varying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr; vLoc = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vPbr; varying vec3 vLoc; uniform vec4 uCanaux; uniform float uVu, uTouche, uBruit; uniform vec3 uLisere;
      float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n31(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <roughnessmap_fragment>', 'float gBr = n31(vLoc * 9.) * .6 + n31(vLoc * 41.) * .4; float roughnessFactor = clamp(vPbr.x + (gBr - .5) * .28 * uBruit, .04, 1.); diffuseColor.rgb *= 1. - .16 * uBruit * (1. - smoothstep(.2, .55, gBr));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
      .replace('#include <emissivemap_fragment>', `
        if (vPbr.z > 0.) {
          float k = vPbr.w < .5 ? uCanaux.x : vPbr.w < 1.5 ? uCanaux.y : vPbr.w < 2.5 ? uCanaux.z : vPbr.w < 3.5 ? uCanaux.w : (step(vPbr.w - 4., uVu * 10.) * 1. + .05);
          totalEmissiveRadiance += vColor.rgb * vPbr.z * k; diffuseColor.rgb *= .15;
        }
        totalEmissiveRadiance += vec3(1., .55, .4) * uTouche;
        totalEmissiveRadiance += uLisere * pow(1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.);`);
  };
  m.customProgramCacheKey = () => 'peinte' + (options.iridescence ? 'i' : '');
  return m;
}

/** Texture dessinée au canevas. */
export function toile(l, h, dessine, { srgb = true, repete = false } = {}) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; dessine(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
