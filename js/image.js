// La chaîne d'image : rendu HDR, halo, puis une seule passe finale (vitesse, choc, étalonnage, grain).
import * as THREE from 'three';
import { FINI } from './ciel.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const FINALE = {
  uniforms: { tDiffuse: { value: null }, uVitesse: { value: 0 }, uChoc: { value: 0 }, uMal: { value: 0 }, uOnde: { value: new THREE.Vector4(0.5, 0.5, -1, 0) }, uT: { value: 0 }, uAspect: { value: 1.7 }, uMenace: { value: 0 }, uVoile: { value: 0 }, uExpo: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `${FINI}
    uniform sampler2D tDiffuse; uniform float uVitesse, uChoc, uMal, uT, uAspect, uMenace, uVoile, uExpo; uniform vec4 uOnde; varying vec2 vUv;
    vec3 lis(vec2 u){ return fini(texture2D(tDiffuse, u).rgb, 64.); }
    vec3 aces(vec3 v){ v *= .92; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return a / b; }
    vec3 film(vec3 c){ const mat3 A = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(B * aces(A * c), 0., 1.); }
    void main(){
      vec2 uv = vUv, c = uv - .5;
      if (uOnde.z >= 0.) { vec2 d = (uv - uOnde.xy) * vec2(uAspect, 1.); float r = length(d), w = r - uOnde.z; uv -= normalize(d + 1e-5) / vec2(uAspect, 1.) * exp(-w * w * 220.) * uOnde.w * .06; }
      vec3 col; float bord = dot(c, c);
      float fl = uVitesse * .055 * smoothstep(.03, .42, bord) + uChoc * .007;
      if (fl > .0006) { col = vec3(0.); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 7; i++) { float k = (float(i) + n) / 7.; col += lis(uv - c * fl * k * 2.); } col /= 7.; }
      else col = lis(uv);
      float ab = (uChoc * .005 + .0008) * bord * 4.; col.r = mix(col.r, lis(uv + c * ab).r, .8); col.b = mix(col.b, lis(uv - c * ab).b, .8);
      col = film(col * uExpo);
      float l = dot(col, vec3(.2126, .7152, .0722));
      col = mix(vec3(l), col, 1.1 - .1 * uMenace); col = mix(col * vec3(.93, .985, 1.07), col * vec3(1.045, 1., .94), smoothstep(.12, .7, l)); // ombres froides, lumières chaudes
      col = mix(col, col * vec3(.95, .9, 1.08), uMenace * .6);
      col *= 1. - bord * .62; col = mix(col, vec3(.75, .06, .10) * (l + .12), clamp(uMal * bord * 2.6, 0., .85));
      col = mix(col, vec3(.02, .035, .04), uVoile);
      col = mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, step(.0031308, col));
      col += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;
      gl_FragColor = vec4(col, 1.);
    }`,
};
export class Image {
  constructor(renderer, scene, camera, q) {
    this.scene = scene; this.camera = camera; this.direct = false;
    this.r = renderer; this.q = q; this.echelle = 1; const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.lissage });
    this.c = new EffectComposer(renderer, t); this.c.addPass(new RenderPass(scene, camera));
    this.halo = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.62, 1.05); this.halo.enabled = q.halo; const hp = this.halo.materialHighPassFilter; hp.fragmentShader = FINI + hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = vec4(fini(texture2D( tDiffuse, vUv ).rgb, 14.), 1.);'); this.c.addPass(this.halo);
    this.f = new ShaderPass(FINALE); this.f.renderToScreen = true; this.c.addPass(this.f); this.u = this.f.uniforms; this.lent = 0; this.vite = 0;
    this.taille();
  }
  taille() { const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), p = Math.min(devicePixelRatio || 1, this.q.points) * this.echelle; this.r.setPixelRatio(p); this.r.setSize(w, h); this.c.setPixelRatio(p); this.c.setSize(w, h); this.u.uAspect.value = w / h; }
  /** Baisse la définition si la machine peine, la remonte si elle respire. */
  mesure(dt) {
    if (dt > 1) return; this.moy = this.moy ? this.moy * 0.95 + dt * 0.05 : dt;
    if (this.moy > 1 / 42) { this.vite = 0; if (++this.lent > 90 && this.echelle > 0.55) { this.echelle = Math.max(0.55, this.echelle - 0.12); this.lent = 0; this.taille(); } }
    else if (this.moy < 1 / 57) { this.lent = 0; if (++this.vite > 700 && this.echelle < 1) { this.echelle = Math.min(1, this.echelle + 0.1); this.vite = 0; this.taille(); } } else this.lent = this.vite = 0;
  }
  rendre(dt) { this.u.uT.value += dt; if (this.direct) { this.r.setRenderTarget(null); this.r.render(this.scene, this.camera); } else this.c.render(dt); }
  /** Part de noir dans l'image qui vient d'être dessinée, de 0 à 1. À appeler dans la foulée du rendu. */
  noir() { const g = this.r.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, b = new Uint8Array(w * 4); let n = 0, k = 0; this.r.setRenderTarget(null); for (let j = 1; j < 12; j++) { g.readPixels(0, Math.floor(h * j / 12), w, 1, g.RGBA, g.UNSIGNED_BYTE, b); for (let i = 0; i < b.length; i += 28) { n++; if (b[i] + b[i + 1] + b[i + 2] < 12) k++; } } return k / n; }
  /** En jeu, le même contrôle toutes les trois secondes, sans faire attendre la carte. Rend la part de noir, ou null tant qu'il n'y a rien à dire. */
  veille(dt) {
    const g = this.r.getContext(), L = 3;
    if (this.attente) { if (g.clientWaitSync(this.attente, 0, 0) === g.TIMEOUT_EXPIRED) return null; g.deleteSync(this.attente); this.attente = null; g.bindBuffer(g.PIXEL_PACK_BUFFER, this.tampon); g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, this.lu); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); let n = 0, k = 0; for (let i = 0; i < this.lu.length; i += 28) { n++; if (this.lu[i] + this.lu[i + 1] + this.lu[i + 2] < 12) k++; } return n ? k / n : null; }
    if ((this.tv = (this.tv ?? 0) + dt) < 3) return null; this.tv = 0; const w = g.drawingBufferWidth, h = g.drawingBufferHeight; this.lu = new Uint8Array(w * 4 * L); this.tampon ??= g.createBuffer(); this.r.setRenderTarget(null); g.bindBuffer(g.PIXEL_PACK_BUFFER, this.tampon); g.bufferData(g.PIXEL_PACK_BUFFER, this.lu.length, g.STREAM_READ);
    for (let j = 0; j < L; j++) g.readPixels(0, Math.floor(h * (j + 1) / (L + 1)), w, 1, g.RGBA, g.UNSIGNED_BYTE, w * 4 * j); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); this.attente = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); return null;
  }
  /** Dernier secours : rendu direct à l'écran, sans halo ni passe finale. */
  simple() { this.direct = true; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.outputColorSpace = THREE.SRGBColorSpace; }
}
