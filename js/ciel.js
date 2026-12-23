// Fin d'après-midi d'octobre : soleil bas dans l'axe des rues, nuages, brume. Quand l'Essaim gagne, le ciel tourne à l'orage.
import * as THREE from 'three';

export const SOLEIL = new THREE.Vector3(-0.9, 0.36, 0.34).normalize();
const glVec = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;

// Une valeur invalide (0/0, puissance d'un négatif) gagne tout l'écran par le halo et toute la ville par les reflets. Les compilateurs des cartes graphiques
// suppriment les tests du genre « !(x < 1e4) » : on regarde donc les bits du nombre, qu'ils ne peuvent pas ignorer.
export const FINI = '\n#ifndef FINI\n#define FINI\n vec3 fini(vec3 c, float m){ return clamp(mix(c, vec3(0.), equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))), 0., m); }\n#endif\n';

// La brume prend la couleur du soleil quand on regarde vers lui, et s'épaissit près de l'eau.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = length(mvPosition.xyz); vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n#endif' + FINI;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  {
    vec3 fd = normalize(vFogDir + vec3(0., 1e-5, 0.)); float prof = max(vFogDepth, 0.);
    float dy = abs(fd.y) < .002 ? .002 : fd.y;
    float hd = exp(-max(cameraPosition.y, 0.) * .0052) * (1. - exp(-prof * dy * .0052)) / (dy * .0052);
    float fogFactor = 1. - exp(-max(hd, 0.) * fogDensity);
    float s = clamp(dot(fd, ${glVec(SOLEIL)}), 0., 1.);
    vec3 fc = fogColor * (1. + vec3(1.15, .62, .22) * pow(s, 5.) + vec3(.35, .16, .02) * s);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, clamp(fogFactor, 0., 1.));
  }
#endif
  // Sur une arête très fine, l'anticrénelage extrapole les valeurs et peut donner un pixel infini, que le halo étale à tout l'écran.
  gl_FragColor.rgb = fini(gl_FragColor.rgb, 24.);`;

const CIEL_FRAG = `${FINI}
  varying vec3 vDir; uniform float uT, uMenace, uEnv; uniform vec3 uFog;
  float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n21(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n21(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
  void main(){
    vec3 d = normalize(vDir), S = ${glVec(SOLEIL)};
    float h = max(d.y, 0.), s = max(dot(d, S), 0.);
    vec3 zen = vec3(.075, .17, .38), mid = vec3(.36, .42, .52), hor = vec3(1.05, .62, .34);
    vec3 c = mix(mid, zen, smoothstep(.08, .75, h));
    float vers = .35 + .65 * pow(max(.5 + .5 * dot(normalize(d.xz + 1e-4), normalize(S.xz)), 0.), 1.6);
    c = mix(c, hor, exp(-h * 7.) * vers);
    c += vec3(1., .45, .14) * (pow(s, 6.) * .28 + pow(s, 48.) * .7);
    // nuages : deux couches éclairées par en dessous
    if (d.y > .015) {
      vec2 p = d.xz / (d.y + .12);
      vec2 v = vec2(uT * .004, uT * .0015);
      float n = fbm(p * 1.15 + v * 3. + 11.), n2 = fbm(p * 1.15 + v * 3. + 11. + S.xz * .16);
      float seuil = mix(.50, .30, uMenace), dens = smoothstep(seuil, seuil + .26, n);
      float lum = clamp((n - n2) * 3.4 + .55, 0., 1.3);
      vec3 clair = mix(vec3(1.25, .72, .42), vec3(1.5, 1.05, .72), h) * (1. + pow(s, 8.) * 1.6), sombre = vec3(.24, .22, .31);
      vec3 cn = mix(sombre, clair, lum);
      vec3 orage = mix(vec3(.055, .035, .09), vec3(.34, .16, .30), lum);
      cn = mix(cn, orage, uMenace);
      c = mix(c, c * vec3(.42, .36, .5), uMenace);
      float hautes = smoothstep(.52, .8, fbm(p * vec2(.5, 1.6) + v + 40.));
      c = mix(c, mix(vec3(1.2, .8, .6), vec3(.4, .2, .4), uMenace), hautes * .3 * smoothstep(.02, .25, d.y));
      c = mix(c, cn, dens * smoothstep(.015, .16, d.y) * .94);
      float ec = pow(max(0., sin(uT * .9) * sin(uT * 2.3) * sin(uT * 5.1)), 9.) * uMenace;
      c += vec3(.9, .5, 1.) * ec * dens * 1.6 * smoothstep(.45, .7, n);
    }
    c += vec3(1., .72, .42) * smoothstep(.99955, .99985, dot(d, S)) * 26. * (1. - uMenace * .85) * (1. - uEnv);
    // sous l'horizon : la brume de la ville
    vec3 bas = uFog * (1. + vec3(1.15, .62, .22) * pow(s, 5.) + vec3(.35, .16, .02) * s);
    c = mix(c, mix(bas, vec3(.10, .095, .105), uEnv * .85), 1. - smoothstep(-.03, .05, d.y));
    // pour les reflets : une ligne de toits au lieu d'un horizon nu
    if (uEnv > .5) { float a = atan(d.z, d.x) * 14.; float t = .10 + .17 * h21(vec2(floor(a), 3.)); c = mix(c, mix(vec3(.13, .12, .14), vec3(.5, .34, .22), step(.62, h21(floor(vec2(a * 6., d.y * 90.))))*.6+0.), (1. - smoothstep(t, t + .015, d.y)) * .8); }
    gl_FragColor = vec4(fini(c, 60.), 1.);
  }`;

export class Ciel {
  constructor(renderer, scene, qualite) {
    this.r = renderer; this.scene = scene; this.menace = 0; this.menaceVoulue = 0; this.eclair = 0;
    this.brume = new THREE.Color(0.40, 0.33, 0.33); this.brumeOrage = new THREE.Color(0.115, 0.085, 0.15);
    scene.fog = new THREE.FogExp2(this.brume.clone(), 0.00125);
    this.u = { uT: { value: 40 }, uMenace: { value: 0 }, uEnv: { value: 0 }, uFog: { value: scene.fog.color } };
    const mat = (env) => new THREE.ShaderMaterial({ uniforms: { ...this.u, uEnv: { value: env } }, vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: CIEL_FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat(0)); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    // reflets
    const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat(1)); m.frustumCulled = false; s.add(m);
    this.sEnv = s; this.pmrem = new THREE.PMREMGenerator(renderer); this.refaireReflets();
    // lumières
    this.soleil = new THREE.DirectionalLight(0xffc48a, 5.2); this.soleil.castShadow = true; this.rayon = qualite.ombreRayon;
    const o = this.soleil.shadow; o.mapSize.set(qualite.ombre, qualite.ombre); Object.assign(o.camera, { left: -this.rayon, right: this.rayon, top: this.rayon, bottom: -this.rayon, near: 10, far: 1500 }); o.bias = -0.0004; o.normalBias = 0.35; o.radius = 2.2;
    scene.add(this.soleil, this.soleil.target);
    this.ambiance = new THREE.HemisphereLight(0x9db4e0, 0x5b4636, 0.85); scene.add(this.ambiance);
  }
  /** Secours : si les reflets sortent noirs sur une carte, on s'en passe et on éclaire par le ciel seul. */
  sansReflets() { this.sans = true; this.scene.environment = null; }
  refaireReflets() {
    if (this.sans) return;
    const a = this.pmrem.fromScene(this.sEnv, 0.0, 0.1, 100); this.scene.environment = a.texture; this.scene.environmentIntensity = 0.85;
    this.cible?.dispose(); this.cible = a; this.menaceReflets = this.menace;
  }
  update(dt, centre) {
    this.u.uT.value += dt;
    this.menace += (this.menaceVoulue - this.menace) * (1 - Math.exp(-0.5 * dt)); this.u.uMenace.value = this.menace;
    if (Math.abs(this.menace - this.menaceReflets) > 0.34) this.refaireReflets();
    this.scene.fog.color.copy(this.brume).lerp(this.brumeOrage, this.menace);
    this.scene.fog.density = 0.00125 + this.menace * 0.0005;
    this.soleil.intensity = 5.2 - 3.3 * this.menace; this.ambiance.intensity = (0.85 - this.menace * 0.15) * (this.sans ? 2.6 : 1);
    // l'ombre suit le joueur, calée sur la grille de la carte d'ombre pour ne pas scintiller
    const o = this.soleil.shadow, t = (2 * this.rayon) / o.mapSize.x, L = SOLEIL;
    const ax = new THREE.Vector3(0, 1, 0).cross(L).normalize(), ay = new THREE.Vector3().crossVectors(L, ax);
    const u = Math.round(centre.dot(ax) / t) * t, v = Math.round(centre.dot(ay) / t) * t, w = centre.dot(L);
    const c = ax.multiplyScalar(u).addScaledVector(ay, v).addScaledVector(L, w);
    this.soleil.target.position.copy(c); this.soleil.position.copy(c).addScaledVector(L, 700);
    this.soleil.target.updateMatrixWorld();
  }
}
