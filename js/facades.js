// Les matières de la ville. Aucune image : briques, fenêtres, pièces éclairées, chaussée et trottoirs sont calculés pixel par pixel.
import * as THREE from 'three';

// Plan de la ville, en mètres. Les avenues suivent z, les rues suivent x.
export const PLAN = { px: 132, pz: 84, avenue: 22, rue: 12, cols: 4, rangs: 7, trottoirX: 4.6, trottoirZ: 3.4 };

// [hauteur d'étage, largeur de travée, fenêtre x0, y0, x1, y1]
export const STYLES = [
  { nom: 'brique', H: 3.3, B: 2.7, f: [0.27, 0.24, 0.73, 0.84] },
  { nom: 'pierre', H: 3.7, B: 2.9, f: [0.24, 0.20, 0.76, 0.84] },
  { nom: 'deco', H: 3.7, B: 2.4, f: [0.22, 0.18, 0.78, 0.88] },
  { nom: 'verre', H: 3.9, B: 1.7, f: [0.03, 0.20, 0.97, 0.985] },
  { nom: 'bandeau', H: 3.7, B: 3.2, f: [0.012, 0.34, 0.988, 0.92] },
  { nom: 'grille', H: 3.8, B: 3.3, f: [0.13, 0.13, 0.87, 0.90] },
];
const tab = (f) => STYLES.map((s) => f(s)).join(', ');
const BRUIT = `
  float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n21(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return n21(p) * .5 + n21(p * 2.03 + 7.) * .27 + n21(p * 4.1 + 3.) * .15 + n21(p * 8.3) * .08; }
  // trait lissé : largeur w autour des entiers de x
  float trait(float x, float w){ float f = fwidth(x) + 1e-5, d = abs(fract(x - .5) - .5); return (1. - smoothstep(w * .5 - f * .5, w * .5 + f, d)) * min(1., w / f * 1.2); }`;

/** Assombrit l'éclairage indirect au fond des rues : dehors, le ciel est loin. */
const OMBRE_RUE = '#include <aomap_fragment>\n { float ao = mix(.42, 1., smoothstep(-6., 85., vWp.y)); reflectedLight.indirectDiffuse *= ao * gAo; reflectedLight.indirectSpecular *= mix(.35, 1., ao) * gAo; }';

export function matiereFacade(qualite) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  const u = m.userData.u = { uAllume: { value: 1 }, uTf: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aFac; attribute vec3 aSty; varying vec2 vFac; flat varying vec3 vSty; varying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFac = aFac; vSty = aSty; vWp = position; vWn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFac; flat varying vec3 vSty; varying vec3 vWp; varying vec3 vWn; uniform float uAllume, uTf;
      float gAo = 1., gRugo = .9, gMetal = 0.; vec3 gEmis = vec3(0.), gPente = vec3(0.);
      ${BRUIT}
      const float HS[6] = float[6](${tab((x) => x.H.toFixed(2))});
      const float BS[6] = float[6](${tab((x) => x.B.toFixed(2))});
      const vec4 FS[6] = vec4[6](${tab((x) => `vec4(${x.f.map((v) => v.toFixed(3)).join(',')})`)});
      // La pièce derrière la vitre : on suit le regard jusqu'au mur, au sol ou au plafond.
      vec3 piece(vec2 p, vec2 dim, vec3 v, float g){
        float D = 3.6 + g * 3.; vec3 t = vec3(((v.x > 0. ? dim.x : 0.) - p.x) / v.x, ((v.y > 0. ? dim.y : 0.) - p.y) / v.y, D / max(v.z, .01));
        float k = min(t.x, min(t.y, t.z)); vec3 q = vec3(p, 0.) + v * k;
        vec3 mur = mix(vec3(.85, .72, .55), vec3(.55, .62, .66), step(.6, fract(g * 7.3))); mur = mix(mur, vec3(.75, .4, .3), step(.88, fract(g * 13.7)));
        vec3 c = mur; if (k == t.y) c = v.y > 0. ? vec3(.95) : vec3(.30, .21, .15);
        else if (k == t.z) { float meuble = step(q.y, dim.y * (.25 + .35 * h11(floor(q.x * 1.3) + g * 91.))); c = mix(c, vec3(.16, .11, .09), meuble * .85); }
        vec3 lampe = vec3(dim.x * (.3 + .4 * fract(g * 5.1)), dim.y * .86, D * .55); float d = length(q - lampe);
        return c * (.22 + 1.9 / (1. + d * d * .55));
      }
      void facade(inout vec3 col){
        vec3 N = normalize(vWn); float graine = vSty.x; int st = int(vSty.y + .5); float loinT = length(vWp - cameraPosition);
        if (N.y > .5) { // toits : gravier, bitume, flaques
          vec2 p = vWp.xz; float n = fbm(p * .35 + graine * 9.); vec3 b = mix(vec3(.115, .11, .115), vec3(.25, .235, .22), h11(graine * 31.));
          col = b * (.65 + .7 * n) * (1. + .5 * (n21(p * 23.) - .5) * (1. - smoothstep(8., 50., loinT))); col *= 1. - .5 * trait(p.x / 6. + graine, .012) - .5 * trait(p.y / 6. + graine, .012);
          float fl = smoothstep(.62, .7, n); gRugo = mix(.95, .12, fl); col *= 1. - .5 * fl; return;
        }
        if (N.y < -.5 || st > 5) { col *= .8 + .4 * fbm(vWp.xz * .7 + vWp.y); gRugo = .85; return; } // corniches, parapets, édicules
        float H = HS[st], B = BS[st]; vec4 F = FS[st]; bool rdc = vSty.z > .5 && vFac.y < 4.8;
        vec2 q = vec2(vFac.x / B, (vFac.y - (vSty.z > .5 ? 4.8 : 0.)) / H), dim = vec2(B, H);
        float boutique = 0.;
        if (rdc) { float L = B * 2.; q = vec2(vFac.x / L, vFac.y / 4.8); dim = vec2(L, 4.8); F = vec4(.05, .09, .95, .68); boutique = 1.; }
        vec2 id = floor(q), f = fract(q), fw = max(fwidth(vec2(vFac.x / dim.x, vFac.y / dim.y)), 1e-5);
        float g = h21(id + graine * 57.), g2 = h21(id * 1.7 + graine * 91. + 5.);
        vec2 a = smoothstep(F.xy - fw * .6, F.xy + fw * .6, f) * (1. - smoothstep(F.zw - fw * .6, F.zw + fw * .6, f));
        float vitre = a.x * a.y, loin = smoothstep(.3, .85, max(fw.x, fw.y)); float part = (F.z - F.x) * (F.w - F.y);
        vec3 mur = col; float tache = fbm(vec2(vFac.x * .13 + graine * 7., vFac.y * .035)); mur *= .72 + .5 * tache;
        float pres = 1. - smoothstep(35., 110., loinT);
        if (st == 0 && pres > 0.) { // briques
          vec2 br = vec2(vFac.x / .42, vFac.y / .135); br.x += .5 * mod(floor(br.y), 2.); float joint = max(trait(br.x, .1), trait(br.y, .16));
          mur = mix(mur, mur * (.72 + .55 * h21(floor(br) + graine)), pres * .75); mur = mix(mur, vec3(.42, .38, .34) * .7, joint * pres * .5);
        }
        if (st == 1) { float jo = max(trait(vFac.y / .9, .035), trait(vFac.x / 1.45 + .5 * mod(floor(vFac.y / .9), 2.), .025)); mur *= 1. - .3 * jo * pres; }
        if (st == 2) { // piles verticales claires, allèges sombres
          float pile = 1. - smoothstep(F.x - .06, F.x, abs(f.x - .5) < .5 - F.x ? 1. : 0.); mur *= mix(.42, 1.12, pile);
          mur *= 1. + .12 * trait(q.x, .16);
        }
        if (st == 5) mur *= 1. - .25 * trait(q.y, .05);
        // encadrements et appuis
        if (st < 2 && !rdc) { float ap = step(F.x - .07, f.x) * step(f.x, F.z + .07) * (step(F.y - .07, f.y) * step(f.y, F.y) + step(F.w, f.y) * step(f.y, F.w + .09)); mur = mix(mur, st == 0 ? vec3(.52, .46, .39) : mur * 1.25, ap * (1. - loin) * .9); }
        // ombre portée par le tableau de la fenêtre, menuiseries
        float bord = st == 3 || st == 4 ? 0. : 1.; vec2 dans = (f - F.xy) / (F.zw - F.xy);
        float menu = 0.; if (st < 2 && !rdc) menu = max(trait(dans.y + .5, .07), step(1.6, B) * trait(dans.x + .5, .05)); else if (rdc) menu = max(trait(dans.x * 3., .05), 0.); else if (st == 5) menu = trait(dans.x * 2., .05);
        float creux = 1. - bord * .55 * (1. - smoothstep(0., .14, 1. - dans.y));
        vec3 T = vec3(N.z, 0., -N.x), vue = normalize(vWp - cameraPosition), v = vec3(dot(vue, T), vue.y, -dot(vue, N));
        // qui est chez soi ?
        float allume = step(boutique > .5 ? .22 : 1. - .34 * uAllume * (st > 2 ? 1.25 : 1.), boutique > .5 ? g : g);
        float etage = st > 2 ? step(.86, h21(vec2(id.y, graine * 13.))) : 0.; allume = max(allume, etage * step(.12, g2));
        vec3 teinte = mix(vec3(1., .62, .28), vec3(1., .84, .62), fract(g * 17.)); teinte = mix(teinte, vec3(.72, .88, 1.), step(st > 2 ? .55 : .9, fract(g * 29.)));
        if (boutique > .5) { float e = fract(g * 41.); teinte = e < .3 ? vec3(1., .55, .22) : e < .55 ? vec3(1., .85, .6) : e < .7 ? vec3(1., .3, .32) : e < .85 ? vec3(.35, .9, .85) : vec3(.95, .9, 1.); teinte = mix(teinte, vec3(1., .86, .68), .5); }
        vec3 lum = teinte * .55;
        #ifdef PIECES
        if (loin < .6 && loinT < 160.) { vec2 p = f * dim; vec3 r = piece(p, dim, vec3(v.x, v.y, max(v.z, .05)), g); lum = teinte * r * .75; if (boutique > .5) { vec2 e = p * vec2(1.7, 1.5) + v.xy * 2.5; float o = step(.42, h21(floor(e) + graine * 40.)) * step(p.y, 2.5); lum *= 1. - .4 * o * step(.12, fract(e.x)) * step(.1, fract(e.y)); } }
        #endif
        float store = step(.45, g2) * step(1. - (g2 - .45) * 1.1, dans.y) * (1. - boutique); lum = mix(lum, teinte * .5, store);
        vec3 verreC = st == 3 ? mix(vec3(.30, .40, .46), vec3(.42, .46, .48), h11(graine * 3.)) : st == 4 ? vec3(.24, .25, .28) : vec3(.20, .22, .25);
        float gv = vitre * (1. - menu * (1. - loin));
        vec3 cVitre = mix(verreC, vec3(.55, .52, .46) * .6, store * (1. - allume));
        float moy = part; gv = mix(gv, moy, loin);
        col = mix(mur, cVitre, gv); if (rdc) { float banne = step(.70, f.y) * step(f.y, .86); vec3 cb = mix(vec3(.05, .16, .17), vec3(.36, .07, .05), step(.4, fract(g * 11.))); cb = mix(cb, vec3(.30, .24, .10), step(.75, fract(g * 23.))); col = mix(col, cb, banne * (1. - loin)); gEmis += teinte * banne * step(.55, g2) * .35 * step(.42, fract(f.x * 9.)) * step(.74, f.y) * step(f.y, .81) * (1. - loin) * allume; }
        col = mix(col, vec3(.10, .09, .085), vitre * menu * (1. - loin) * .8);
        gRugo = mix(.88, store > .5 ? .5 : .07, gv); gMetal = gv * (st > 2 ? .82 : .62) * (1. - store * .8);
        if (st == 3) { gMetal = max(gMetal, .55); gRugo = min(gRugo, .35); }
        float puissance = (boutique > .5 ? 1.5 : 1.) * creux; float am = mix(allume, boutique > .5 ? .75 : .34 * uAllume, loin);
        gEmis += mix(lum, teinte * .42, loin) * am * gv * puissance * mix(1., .75, loin);
        gPente = (T * (g - .5) + vec3(0., g2 - .5, 0.)) * (st > 2 ? .035 : .05) * gv * (1. - loin * .7);
        gAo = mix(1., creux, vitre * (1. - loin)) * mix(.6, 1., smoothstep(0., 3., vFac.y + (vSty.z > .5 ? 0. : 3.)));
      }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n facade(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRugo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * gPente);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gEmis;').replace('#include <aomap_fragment>', OMBRE_RUE);
  };
  m.defines = { ...(m.defines ?? {}), ...(qualite.pieces ? { PIECES: 1 } : {}) };
  m.customProgramCacheKey = () => 'facade' + (qualite.pieces ? 1 : 0);
  return m;
}

/** Chaussée, trottoirs et pelouse, lus directement dans les coordonnées du monde. */
export function matiereSol(parc) {
  const P = PLAN, m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, color: 0xffffff });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; float gAo = 1., gRugo = .9;
      ${BRUIT}
      void sol(inout vec3 col){
        vec2 p = vWp.xz; float loin = length(vWp - cameraPosition), pres = 1. - smoothstep(30., 140., loin);
        // distance signée au milieu de l'avenue et de la rue les plus proches
        float ax = mod(p.x, ${P.px.toFixed(1)}) - ${(P.px / 2).toFixed(1)}, rz = mod(p.y, ${P.pz.toFixed(1)}) - ${(P.pz / 2).toFixed(1)};
        bool av = abs(ax) < ${(P.avenue / 2).toFixed(1)}, ru = abs(rz) < ${(P.rue / 2).toFixed(1)};
        float grain = fbm(p * .55), gros = fbm(p * .045 + 5.);
        if (vWp.y > .08) {
          vec4 pk = vec4(${parc.map((v) => v.toFixed(1)).join(',')});
          if (p.x > pk.x && p.x < pk.z && p.y > pk.y && p.y < pk.w) { // le parc : pelouse et allées
            float al = min(abs(sin(p.x * .021 + sin(p.y * .017) * 1.4) * 40.), abs(sin(p.y * .019 + sin(p.x * .023) * 1.7) * 44.)); float ch = 1. - smoothstep(2.2, 2.9, al);
            col = mix(mix(vec3(.10, .13, .035), vec3(.24, .20, .05), gros), vec3(.05, .08, .02), grain * .5); col = mix(col, vec3(.55, .20, .05), smoothstep(.62, .8, n21(p * 1.7)) * .5 * smoothstep(.4, .7, gros)); col = mix(col, vec3(.34, .29, .23), ch); gRugo = .95; return;
          }
          float j = max(trait(p.x / 1.5, .022), trait(p.y / 1.5, .022));
          col = vec3(.30, .285, .27) * (.72 + .45 * grain) * (.9 + .2 * h21(floor(p / 1.5))); col *= 1. - .45 * j * pres;
          col = mix(col, vec3(.05), smoothstep(.86, .9, n21(p * 3.1)) * .35 * pres); // vieux chewing-gums
          gRugo = .84 - .3 * smoothstep(.6, .75, gros); return;
        }
        // asphalte : rustines, fissures, traces de pneus, flaques
        col = vec3(.062, .062, .068) * (.75 + .6 * grain); col *= 1. + .35 * (n21(p * 14.) - .5) * pres;
        vec2 ru2 = floor(p / vec2(7., 11.)); col *= 1. - .28 * step(.82, h21(ru2)) * step(.12, fract(p.x / 7.)) * step(.2, fract(p.y / 11.));
        col *= 1. - .5 * (1. - smoothstep(.0, .012 + fwidth(gros), abs(fract(gros * 9.) - .5) * .11)) * pres;
        float flaque = smoothstep(.57, .66, fbm(p * .06 + 20.)); gRugo = mix(.82, .06, flaque); col *= 1. - .45 * flaque;
        vec3 blanc = vec3(.62, .60, .55), jaune = vec3(.72, .46, .07); float use = .45 + .55 * smoothstep(.3, .55, n21(p * 2.3)); float mq = 0.; vec3 cm = blanc;
        if (av && !ru) {
          float d = abs(rz) - ${(P.rue / 2).toFixed(1)}; // distance au carrefour
          if (d < 4.6 && d > 1.) mq = step(.5, fract(ax / 1.3)); else if (d < 6.2 && d > 5.5) mq = 1.;
          else if (d > 6.2) { mq = trait((ax + ${(P.avenue / 2).toFixed(1)}) / ${(P.avenue / 6).toFixed(4)}, .04) * step(.5, fract(p.y / 7.)) * step(abs(ax), ${(P.avenue / 2 - 1.5).toFixed(1)}); float bd = trait((abs(ax) - ${(P.avenue / 2 - 0.35).toFixed(2)}) / 3., .05); mq = max(mq, bd * step(${(P.avenue / 2 - 1).toFixed(1)}, abs(ax))); }
        } else if (ru && !av) {
          float d = abs(ax) - ${(P.avenue / 2).toFixed(1)};
          if (d < 4.2 && d > 1.) mq = step(.5, fract(rz / 1.2)); else if (d < 5.7 && d > 5.) mq = 1.;
          else if (d > 5.7) { mq = trait(rz / 3., .05) * step(abs(rz), .8); cm = jaune; }
        }
        col = mix(col, cm, mq * use * .85); gRugo = mix(gRugo, .6, mq * .7);
        vec2 pl = p / vec2(${(P.px / 3).toFixed(1)}, 28.), pf = (fract(pl) - .5) * vec2(${(P.px / 3).toFixed(1)}, 28.); float r = length(pf); // plaques d'égout
        col = mix(col, vec3(.04, .035, .03) * (1. + step(.5, fract(r * 9.))), 1. - smoothstep(.42, .45, r));
        gAo = 1.;
      }`)
      .replace('#include <color_fragment>', 'sol(diffuseColor.rgb);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRugo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;').replace('#include <aomap_fragment>', OMBRE_RUE);
  };
  m.customProgramCacheKey = () => 'sol';
  return m;
}

export function matiereEau() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0b1a1f, roughness: 0.09, metalness: 0.35 }), u = m.userData.u = { uTe: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vWp; uniform float uTe; ${BRUIT}
      float onde(vec2 p){ return n21(p * .11 + vec2(uTe * .22, uTe * .1)) * .9 + n21(p * .33 - vec2(uTe * .3, -uTe * .24)) * .4 + n21(p * 1.1 + uTe * .6) * .13; }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 p = vWp.xz; float e = .35, k = 1.5 / (1. + length(vWp - cameraPosition) * .004); float a = onde(p); vec3 n = normalize(vec3((a - onde(p + vec2(e, 0.))) * k, 1., (a - onde(p + vec2(0., e))) * k)); normal = normalize(mat3(viewMatrix) * n); }`);
  };
  return m;
}
