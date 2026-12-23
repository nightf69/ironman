// L'armure Gerfaut : tête de faucon, ailes à plumes, diapasons aux avant-bras, vumètre au plastron.
// Sculptée face à +z puis retournée : dans le jeu, l'avant est -z comme la caméra. G est le côté gauche du pilote (+x).
import * as THREE from 'three';
import { V, amorti, borne, mele, loft, plaque, boite, cyl, boule, poser, peindre, assembler, miroir, matierePeinte } from './outils.js';

const IVOIRE = [0xeee3cf, 0.34, 0.08], PETROLE = [0x0d4653, 0.32, 0.65], CUIVRE = [0xc4703c, 0.26, 0.95], SOMBRE = [0x15191c, 0.62, 0.45], ACIER = [0x7d8486, 0.3, 0.9];
const JET = (k = 3) => [0x5ff5e0, 0.4, 0, k, 0], VISEUR = [0x6ff7e4, 0.2, 0, 1.7, 1], CANON = (k = 2.2) => [0x5ff5e0, 0.3, 0, k, 2];
const L = (s, o) => loft(s, o);

function bassin() {
  const garde = plaque([[-0.062, 0.075], [0.062, 0.075], [0.08, -0.03], [0.02, -0.15], [-0.05, -0.12], [-0.078, -0.02]], 0.026, 0.007, 0.16);
  const g = peindre(poser(garde, [0.155, -0.005, 0], [0, Math.PI / 2, 0.12]), IVOIRE);
  const boulon = peindre(poser(cyl(0.021, 0.021, 0.02, 16), [0.176, 0.02, 0], [0, 0, Math.PI / 2 + 0.12]), CUIVRE);
  return assembler([
    peindre(L([{ y: -0.12, a: 0.07, b: 0.075 }, { y: -0.05, a: 0.135, b: 0.105 }, { y: 0.05, a: 0.135, b: 0.1 }, { y: 0.12, a: 0.12, b: 0.088 }], { lisse: 2 }), SOMBRE),
    peindre(L([{ y: 0.045, a: 0.143, b: 0.108, e: 2.8 }, { y: 0.085, a: 0.142, b: 0.107, e: 2.8 }], {}), PETROLE),
    peindre(poser(plaque([[-0.075, 0.075], [0.075, 0.075], [0.058, -0.02], [0.022, -0.125], [-0.022, -0.125], [-0.058, -0.02]], 0.028, 0.008, 0.16), [0, -0.01, 0.112]), IVOIRE),
    peindre(poser(plaque([[-0.02, 0.05], [0.02, 0.05], [0.008, -0.07], [-0.008, -0.07]], 0.02, 0.005), [0, 0, 0.128]), CUIVRE),
    peindre(poser(plaque([[-0.09, 0.07], [0.09, 0.07], [0.06, -0.07], [0, -0.11], [-0.06, -0.07]], 0.026, 0.008, 0.16), [0, -0.01, -0.112], [0, Math.PI, 0]), IVOIRE),
    g, miroir(g), boulon, miroir(boulon)]);
}
function torse() {
  const l = [];
  l.push(peindre(L([{ y: -0.04, a: 0.115, b: 0.085 }, { y: 0.06, a: 0.118, b: 0.088 }, { y: 0.18, a: 0.13, b: 0.095 }], { lisse: 1 }), SOMBRE));
  [[0.0, 0.122], [0.05, 0.126], [0.1, 0.132]].forEach(([y, a]) => l.push(peindre(L([{ y, a: a * 0.98, bv: a * 0.8, br: a * 0.74, b: 0, e: 2.7 }, { y: y + 0.012, a, bv: a * 0.84, br: a * 0.77, b: 0, e: 2.7 }, { y: y + 0.034, a, bv: a * 0.84, br: a * 0.77, b: 0, e: 2.7 }, { y: y + 0.042, a: a * 0.97, bv: a * 0.79, br: a * 0.74, b: 0, e: 2.7 }], {}), y === 0.05 ? IVOIRE : PETROLE)));
  // cage thoracique
  l.push(peindre(L([{ y: 0.14, a: 0.13, bv: 0.098, br: 0.09, b: 0, e: 2.6 }, { y: 0.2, a: 0.17, bv: 0.12, br: 0.105, b: 0, e: 2.8 }, { y: 0.29, a: 0.205, bv: 0.142, br: 0.12, b: 0, e: 3 }, { y: 0.37, a: 0.2, bv: 0.13, br: 0.12, b: 0, e: 2.8 }, { y: 0.425, a: 0.15, bv: 0.1, br: 0.1, b: 0, e: 2.5 }, { y: 0.455, a: 0.09, b: 0.078 }], { n: 32, lisse: 3 }), PETROLE));
  const pec = peindre(poser(plaque([[-0.078, 0.062], [0.05, 0.085], [0.098, 0.055], [0.1, -0.02], [0.05, -0.078], [-0.068, -0.05]], 0.05, 0.012, 0.3), [0.113, 0.318, 0.143], [-0.14, 0.27, 0.04]), IVOIRE);
  const flanc = peindre(poser(plaque([[-0.06, 0.05], [0.055, 0.055], [0.05, -0.02], [0.01, -0.075], [-0.045, -0.06]], 0.024, 0.008, 0.2), [0.13, 0.196, 0.093], [0.12, 0.62, 0.1]), IVOIRE);
  const cote = peindre(poser(plaque([[-0.075, 0.07], [0.075, 0.075], [0.06, -0.06], [-0.03, -0.09], [-0.07, -0.04]], 0.024, 0.008, 0.2), [0.192, 0.27, -0.01], [0, Math.PI / 2, 0.16]), IVOIRE);
  const clav = peindre(poser(boite(0.13, 0.018, 0.03), [0.105, 0.412, 0.098], [-0.5, 0.35, -0.12]), CUIVRE);
  // tuyères dorsales
  const nac = [peindre(L([{ y: -0.15, a: 0.043, b: 0.043, e: 2 }, { y: -0.09, a: 0.062, b: 0.062, e: 2 }, { y: 0.04, a: 0.066, b: 0.066, e: 2 }, { y: 0.12, a: 0.054, b: 0.054, e: 2 }, { y: 0.135, a: 0.05, b: 0.05, e: 2 }], { lisse: 2 }), IVOIRE), peindre(cyl(0.054, 0.046, 0.03, 20).translate(0, 0.137, 0), CUIVRE), peindre(cyl(0.04, 0.04, 0.012, 20).translate(0, 0.15, 0), SOMBRE), peindre(L([{ y: -0.215, a: 0.052, b: 0.052, e: 2 }, { y: -0.17, a: 0.044, b: 0.044, e: 2 }, { y: -0.14, a: 0.046, b: 0.046, e: 2 }], { bouts: false }), CUIVRE), peindre(cyl(0.043, 0.043, 0.01, 20).translate(0, -0.19, 0), JET(4)), peindre(cyl(0.069, 0.069, 0.016, 24, true).translate(0, 0.02, 0), PETROLE), peindre(cyl(0.069, 0.069, 0.007, 24, true).translate(0, -0.012, 0), JET(1.4))].map((g) => poser(g, [0.098, 0.262, -0.168], [0.1, 0, 0.13]));
  const omo = peindre(poser(plaque([[-0.07, 0.08], [0.06, 0.095], [0.085, 0.02], [0.03, -0.1], [-0.055, -0.06]], 0.03, 0.01, 0.25), [0.115, 0.325, -0.118], [0.12, Math.PI - 0.24, 0]), IVOIRE);
  l.push(pec, miroir(pec), flanc, miroir(flanc), cote, miroir(cote), clav, miroir(clav), omo, miroir(omo), ...nac, ...nac.map(miroir));
  l.push(peindre(poser(plaque([[-0.024, 0.1], [0.024, 0.1], [0.03, -0.1], [-0.03, -0.1]], 0.035, 0.008), [0, 0.3, -0.135]), CUIVRE));
  // le vumètre : deux colonnes de dix segments
  l.push(peindre(poser(plaque([[-0.047, 0.098], [0.047, 0.098], [0.026, -0.105], [-0.026, -0.105]], 0.03, 0.007), [0, 0.292, 0.142], [-0.1, 0, 0]), SOMBRE));
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) l.push(peindre(poser(boite(0.017 + i * 0.0016, 0.0105, 0.01), [s * (0.0125 + i * 0.0014), 0.2 + i * 0.0188, 0.1465 + i * 0.0021]), [i > 7 ? 0xff8a3c : 0x5ff5e0, 0.4, 0, i > 7 ? 3.4 : 2.4, 4 + i]));
  l.push(peindre(L([{ y: 0.43, a: 0.098, b: 0.092 }, { y: 0.462, a: 0.09, b: 0.086 }, { y: 0.478, a: 0.076, b: 0.076 }], {}), CUIVRE), peindre(L([{ y: 0.44, a: 0.062, b: 0.062 }, { y: 0.53, a: 0.056, b: 0.058 }], {}), SOMBRE));
  return assembler(l);
}
function tete() {
  const S = [{ y: 0.0, a: 0.05, bv: 0.066, br: 0.06, b: 0 }, { y: 0.035, a: 0.071, bv: 0.09, br: 0.078, b: 0 }, { y: 0.09, a: 0.085, bv: 0.103, br: 0.098, b: 0 }, { y: 0.15, a: 0.09, bv: 0.104, br: 0.112, b: 0 }, { y: 0.205, a: 0.083, bv: 0.088, br: 0.112, b: 0 }, { y: 0.245, a: 0.06, bv: 0.055, br: 0.088, b: 0 }, { y: 0.268, a: 0.022, bv: 0.018, br: 0.045, b: 0 }];
  const l = [peindre(L(S, { n: 34, lisse: 4 }), IVOIRE, 0.9)];
  // bandeau : une seule visière qui plonge vers le bec
  const bande = (dy0, dy1, sup, arc, m) => { const p = [], ix = [], n = 30; for (let j = 0; j <= 3; j++) for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * arc, q = Math.abs(t) / arc, haut = 0.158 + 0.022 * q - 0.012 * (1 - q) ** 3, bas = 0.128 + 0.026 * q - 0.036 * (1 - q) ** 2.4, y = mele(bas + dy0, haut + dy1, j / 3), a = 0.0905 + sup, b = 0.1055 + sup - Math.max(0, y - 0.15) * 0.18, r = 1 / (Math.abs(Math.sin(t) / a) ** 2.3 + Math.abs(Math.cos(t) / b) ** 2.3) ** (1 / 2.3); p.push(Math.sin(t) * r, y, Math.cos(t) * r); } for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return peindre(g, m, 1.2); };
  l.push(bande(-0.011, 0.011, 0.003, 1.62, SOMBRE), bande(0, 0, 0.0065, 1.42, VISEUR));
  const prof = (c, e, m, b = 0.004) => peindre(poser(plaque(c, e, b), [0, 0, 0], [0, -Math.PI / 2, 0]), m); // contour en (z, y)
  l.push(prof([[0.075, 0.244], [0.1, 0.205], [0.117, 0.172], [0.112, 0.162], [0.09, 0.17], [0.03, 0.245], [-0.06, 0.262], [-0.13, 0.235], [-0.15, 0.255], [-0.06, 0.292], [0.035, 0.285]], 0.017, CUIVRE));
  l.push(prof([[0.098, 0.097], [0.122, 0.092], [0.141, 0.062], [0.134, 0.024], [0.112, 0.036], [0.08, 0.03]], 0.03, CUIVRE, 0.009));
  const ouie = poser(prof([[0.028, 0.085], [0.045, 0.15], [-0.03, 0.198], [-0.17, 0.262], [-0.235, 0.268], [-0.14, 0.2], [-0.075, 0.12], [-0.03, 0.08]], 0.013, PETROLE), [0.0975, 0, 0], [0, -0.16, 0.06]);
  const rond = peindre(poser(cyl(0.024, 0.026, 0.016, 20), [0.1, 0.126, -0.008], [0, 0, Math.PI / 2]), CUIVRE), joue = peindre(poser(plaque([[-0.03, 0.028], [0.035, 0.02], [0.03, -0.018], [-0.018, -0.034]], 0.012, 0.004, 0.1), [0.068, 0.068, 0.076], [0.1, 0.78, 0]), PETROLE);
  l.push(ouie, miroir(ouie), rond, miroir(rond), joue, miroir(joue));
  return assembler(l);
}
function plume(i) {
  const lg = [0.86, 0.78, 0.66, 0.52][i], h = 0.085 - i * 0.008, c = [[0, h * 0.42], [lg * 0.55, h * 0.5], [lg * 0.93, h * 0.12], [lg, -h * 0.2], [lg * 0.86, -h * 0.55], [lg * 0.2, -h * 0.62], [0, -h * 0.4]];
  const bout = [[lg * 0.62, h * 0.43], [lg * 0.94, h * 0.1], [lg * 0.995, -h * 0.2], [lg * 0.86, -h * 0.5], [lg * 0.7, -h * 0.52]];
  return assembler([peindre(plaque(c, 0.013, 0.004), i === 0 ? PETROLE : IVOIRE), peindre(plaque(bout, 0.017, 0.003), i === 0 ? CUIVRE : PETROLE), peindre(poser(boite(lg * 0.62, 0.007, 0.016), [lg * 0.42, -h * 0.5, 0], [0, 0, -0.012]), JET(1.6)), peindre(poser(cyl(0.024, 0.024, 0.03, 14), [0.005, 0, 0], [Math.PI / 2, 0, 0]), ACIER)]);
}
function epaule() {
  const r = L([{ y: -0.085, a: 0.094, b: 0.1, e: 2.5 }, { y: -0.03, a: 0.1, b: 0.106, e: 2.5 }, { y: 0.03, a: 0.088, b: 0.095, e: 2.4 }, { y: 0.07, a: 0.05, b: 0.06, e: 2.2 }, { y: 0.083, a: 0.012, b: 0.016 }], { n: 26, lisse: 3 });
  return assembler([peindre(poser(r, [0.022, 0.012, 0], [0, 0, -0.3]), IVOIRE), peindre(poser(L([{ y: -0.128, a: 0.082, b: 0.088, e: 2.5 }, { y: -0.075, a: 0.09, b: 0.096, e: 2.5 }], {}), [0.012, 0.012, 0], [0, 0, -0.24]), PETROLE), peindre(poser(plaque([[-0.02, 0.05], [0.02, 0.05], [0.014, -0.075], [-0.014, -0.075]], 0.016, 0.004), [0.121, 0.0, 0], [0, Math.PI / 2, 0.02]), CUIVRE)]);
}
function bras() { return assembler([peindre(L([{ y: 0, a: 0.05, b: 0.052 }, { y: -0.14, a: 0.046, b: 0.05 }, { y: -0.29, a: 0.04, b: 0.042 }], { lisse: 1 }), SOMBRE), peindre(L([{ y: -0.105, a: 0.056, b: 0.06, e: 2.6 }, { y: -0.13, a: 0.062, b: 0.066, e: 2.8 }, { y: -0.21, a: 0.057, b: 0.06, e: 2.8 }, { y: -0.235, a: 0.05, b: 0.053, e: 2.6 }], { lisse: 1 }), PETROLE), peindre(boule(0.045, 16, 10).translate(0, -0.29, 0), ACIER)]); }
function avantBras() {
  const l = [peindre(L([{ y: -0.02, a: 0.042, b: 0.046 }, { y: -0.27, a: 0.036, b: 0.038 }], {}), SOMBRE), peindre(L([{ y: -0.035, a: 0.05, b: 0.055, e: 2.6 }, { y: -0.075, a: 0.066, b: 0.069, e: 2.8 }, { y: -0.15, a: 0.063, b: 0.066, e: 3 }, { y: -0.2, a: 0.055, b: 0.057, e: 3 }], { n: 26, lisse: 2 }), IVOIRE), peindre(L([{ y: -0.196, a: 0.052, b: 0.054, e: 3 }, { y: -0.21, a: 0.058, b: 0.06, e: 3 }, { y: -0.245, a: 0.054, b: 0.056, e: 3 }, { y: -0.252, a: 0.046, b: 0.047, e: 3 }], {}), PETROLE), peindre(poser(cyl(0.032, 0.032, 0.105, 16), [0, 0, 0], [0, 0, Math.PI / 2]), CUIVRE)];
  // diapason
  l.push(peindre(poser(plaque([[-0.03, 0.03], [0.03, 0.03], [0.034, -0.03], [-0.034, -0.03]], 0.026, 0.006), [0.076, -0.09, 0], [0, Math.PI / 2, 0]), CUIVRE));
  for (const s of [-1, 1]) l.push(peindre(poser(boite(0.013, 0.25, 0.014), [0.08, -0.235, s * 0.024]), ACIER), peindre(poser(boite(0.017, 0.022, 0.02), [0.08, -0.362, s * 0.024]), CUIVRE));
  l.push(peindre(poser(boite(0.007, 0.2, 0.012), [0.077, -0.225, 0]), CANON(2.6)));
  return assembler(l);
}
function main() {
  const l = [peindre(L([{ y: 0.01, a: 0.032, b: 0.034 }, { y: -0.03, a: 0.026, b: 0.044, e: 3.4 }, { y: -0.088, a: 0.022, b: 0.045, e: 3.6 }], {}), SOMBRE), peindre(poser(plaque([[-0.036, 0.034], [0.036, 0.034], [0.042, -0.032], [-0.042, -0.032]], 0.014, 0.005), [0.03, -0.05, 0], [0, Math.PI / 2, 0]), IVOIRE)];
  for (let i = 0; i < 4; i++) { const z = -0.034 + i * 0.0225, s = i === 0 ? 0.86 : 1; l.push(peindre(poser(boite(0.022, 0.042 * s, 0.019), [0.004, -0.108, z], [0, 0, 0.35]), PETROLE), peindre(poser(boite(0.019, 0.036 * s, 0.017), [-0.015, -0.13, z], [0, 0, -0.9]), SOMBRE), peindre(poser(boite(0.017, 0.028 * s, 0.016), [-0.034, -0.122, z], [0, 0, -2.2]), SOMBRE)); }
  l.push(peindre(poser(boite(0.02, 0.05, 0.02), [-0.022, -0.065, 0.05], [0.5, 0, -0.35]), PETROLE)); return assembler(l);
}
function cuisse() {
  return assembler([peindre(L([{ y: 0.03, a: 0.072, b: 0.08 }, { y: -0.08, a: 0.074, b: 0.08 }, { y: -0.27, a: 0.052, b: 0.058 }, { y: -0.44, a: 0.047, b: 0.052 }], { lisse: 2 }), SOMBRE),
    peindre(L([{ y: -0.045, a: 0.082, b: 0.09, x: 0.006, z: 0.006, e: 2.6 }, { y: -0.1, a: 0.09, b: 0.098, x: 0.008, z: 0.008, e: 2.8 }, { y: -0.24, a: 0.076, b: 0.083, x: 0.006, z: 0.008, e: 2.8 }, { y: -0.33, a: 0.061, b: 0.067, x: 0.003, z: 0.006, e: 2.7 }], { n: 28, lisse: 3 }), IVOIRE),
    peindre(poser(plaque([[-0.03, 0.12], [0.034, 0.1], [0.024, -0.1], [-0.012, -0.13]], 0.018, 0.005), [0.093, -0.19, 0.008], [0, Math.PI / 2, -0.07]), PETROLE),
    peindre(L([{ y: -0.335, a: 0.058, b: 0.063, z: 0.005, e: 2.7 }, { y: -0.36, a: 0.06, b: 0.065, z: 0.005, e: 2.7 }, { y: -0.378, a: 0.055, b: 0.06, z: 0.004, e: 2.7 }], {}), PETROLE)]);
}
function tibia() {
  return assembler([peindre(L([{ y: 0.02, a: 0.046, b: 0.05 }, { y: -0.41, a: 0.036, b: 0.042 }], {}), SOMBRE), peindre(poser(cyl(0.05, 0.05, 0.1, 18), [0, 0, 0], [0, 0, Math.PI / 2]), ACIER),
    peindre(L([{ y: -0.05, a: 0.056, bv: 0.06, br: 0.058, b: 0, e: 2.6 }, { y: -0.12, a: 0.071, bv: 0.068, br: 0.094, b: 0, e: 2.7 }, { y: -0.2, a: 0.069, bv: 0.064, br: 0.09, b: 0, e: 2.7 }, { y: -0.31, a: 0.057, bv: 0.055, br: 0.064, b: 0, e: 2.7 }, { y: -0.385, a: 0.055, bv: 0.058, br: 0.06, b: 0, e: 2.6 }], { n: 28, lisse: 3 }), IVOIRE),
    peindre(poser(plaque([[-0.036, 0.055], [0, 0.082], [0.036, 0.055], [0.046, -0.012], [0, -0.075], [-0.046, -0.012]], 0.03, 0.01, 0.08), [0, 0.008, 0.062], [-0.06, 0, 0]), CUIVRE),
    peindre(poser(plaque([[-0.026, 0.1], [0.026, 0.1], [0.016, -0.14], [-0.016, -0.14]], 0.02, 0.006), [0, -0.21, 0.064], [0.03, 0, 0]), PETROLE),
    peindre(poser(boite(0.07, 0.1, 0.035), [0, -0.16, -0.088], [0.14, 0, 0]), PETROLE), peindre(poser(boite(0.05, 0.012, 0.03), [0, -0.216, -0.094]), JET(4)),
    ...[0, 1, 2].map((i) => peindre(poser(boite(0.052, 0.007, 0.01), [0, -0.13 - i * 0.02, -0.108], [0.14, 0, 0]), JET(1.2)))]);
}
function pied() {
  const s = (z, y0, y1, a, e = 3) => ({ y: z, a, b: (y1 - y0) / 2, z: -(y0 + y1) / 2, e });
  const dur = L([s(-0.085, -0.07, 0.01, 0.036), s(-0.04, -0.075, 0.045, 0.047), s(0.03, -0.076, 0.035, 0.05), s(0.1, -0.076, -0.012, 0.052), s(0.16, -0.076, -0.034, 0.045), s(0.185, -0.07, -0.05, 0.028)], { n: 24, lisse: 2 }); dur.rotateX(Math.PI / 2);
  const sem = L([s(-0.092, -0.092, -0.07, 0.04), s(0.04, -0.092, -0.07, 0.054), s(0.17, -0.09, -0.066, 0.046), s(0.195, -0.084, -0.066, 0.026)], { n: 20, lisse: 1 }); sem.rotateX(Math.PI / 2);
  return assembler([peindre(dur, IVOIRE), peindre(sem, SOMBRE), peindre(poser(plaque([[-0.03, 0.05], [0.03, 0.05], [0.038, -0.045], [-0.038, -0.045]], 0.016, 0.005), [0, 0.0, 0.082], [-1.15, 0, 0]), PETROLE), peindre(poser(cyl(0.026, 0.026, 0.006, 16), [0, -0.093, -0.045]), JET(3.4)), peindre(poser(cyl(0.022, 0.022, 0.115, 14), [0, 0.0, 0], [0, 0, Math.PI / 2]), CUIVRE)]);
}

// ── poses : rotations en radians, par os ──
const POSES = {
  sol: { torse: [0.03, 0, 0], tete: [0, 0, 0], brasG: [0.04, 0, 0.2], brasD: [0.04, 0, -0.2], avG: [-0.34, 0, 0], avD: [-0.34, 0, 0], cuisseG: [-0.05, 0, 0.09], cuisseD: [0.03, 0, -0.09], tibiaG: [0.08, 0, 0], tibiaD: [0.06, 0, 0], piedG: [-0.03, 0.12, 0], piedD: [-0.08, -0.12, 0], ailes: 0 },
  vol: { torse: [0.05, 0, 0], tete: [-0.05, 0, 0], brasG: [0.32, 0, 0.46], brasD: [0.32, 0, -0.46], avG: [-0.62, 0, 0], avD: [-0.62, 0, 0], cuisseG: [-0.42, 0, 0.1], cuisseD: [0.12, 0, -0.08], tibiaG: [0.86, 0, 0], tibiaD: [0.4, 0, 0], piedG: [0.55, 0, 0], piedD: [0.65, 0, 0], ailes: 0.55 },
  rapide: { torse: [-0.06, 0, 0], tete: [-1.02, 0, 0], brasG: [0.2, 0, 0.3], brasD: [0.2, 0, -0.3], avG: [-0.1, 0, 0], avD: [-0.1, 0, 0], cuisseG: [0.06, 0, 0.05], cuisseD: [0.02, 0, -0.05], tibiaG: [0.1, 0, 0], tibiaD: [0.16, 0, 0], piedG: [1.05, 0, 0], piedD: [1.05, 0, 0], ailes: 1 },
  accroupi: { torse: [0.62, 0, 0], tete: [-0.5, 0, 0], brasG: [0.75, 0, 0.75], brasD: [-0.72, 0, -0.15], avG: [-0.3, 0, 0], avD: [-0.15, 0, 0], cuisseG: [-1.75, 0, 0.28], cuisseD: [-0.42, 0, -0.22], tibiaG: [1.75, 0, 0], tibiaD: [1.9, 0, 0], piedG: [-0.3, 0, 0], piedD: [0.6, 0, 0], ailes: 0.8 },
  larsen: { torse: [0.12, 0, 0], tete: [-0.1, 0, 0], brasG: [-1.42, 0, 0.34], brasD: [-1.42, 0, -0.34], avG: [-0.12, 0, 0], avD: [-0.12, 0, 0], cuisseG: [-0.5, 0, 0.18], cuisseD: [0.3, 0, -0.18], tibiaG: [0.8, 0, 0], tibiaD: [0.5, 0, 0], piedG: [0.5, 0, 0], piedD: [0.6, 0, 0], ailes: 1 },
  garde: { torse: [0.1, -0.2, 0], tete: [-0.05, 0.15, 0], brasG: [-1.05, 0, 0.12], brasD: [0.3, 0, -0.4], avG: [-1.35, 0, -0.5], avD: [-0.8, 0, 0], ailes: 0.35 },
  mort: { torse: [-0.3, 0.2, 0.1], tete: [0.5, 0.3, 0], brasG: [-0.4, 0, 1.3], brasD: [0.3, 0, -1.1], avG: [-0.5, 0, 0], avD: [-0.7, 0, 0], cuisseG: [-0.5, 0, 0.3], cuisseD: [0.25, 0, -0.2], tibiaG: [0.9, 0, 0], tibiaD: [0.5, 0, 0], piedG: [0.4, 0, 0], piedD: [0.4, 0, 0], ailes: 0.3 },
};
const OS = ['torse', 'tete', 'brasG', 'brasD', 'avG', 'avD', 'cuisseG', 'cuisseD', 'tibiaG', 'tibiaD', 'piedG', 'piedD'];

export class Armure {
  constructor() {
    this.mat = matierePeinte({ clearcoat: 0.55, clearcoatRoughness: 0.18, envMapIntensity: 1.25 }, { bruit: 0.55, lisere: new THREE.Color(0.05, 0.06, 0.07) }); this.u = this.mat.userData.u;
    this.groupe = new THREE.Group(); const O = this.os = {};
    const os = (nom, parent, p, g) => { const b = new THREE.Group(); b.position.set(...p); parent.add(b); O[nom] = b; if (g) { const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; b.add(m); } return b; };
    const demi = new THREE.Group(); demi.rotation.y = Math.PI; this.groupe.add(demi);
    const H = this.hanche = 1.0; const corps = os('corps', demi, [0, H, 0]), bas = os('bassin', corps, [0, 0, 0], bassin()), tor = os('torse', bas, [0, 0.12, 0], torse()); os('tete', tor, [0, 0.505, 0.008], tete());
    const E = epaule(), B = bras(), A = avantBras(), M = main(), C = cuisse(), T = tibia(), P = pied(), Pl = [0, 1, 2, 3].map(plume);
    for (const [k, s] of [['G', 1], ['D', -1]]) {
      const g = (x) => (s > 0 ? x : miroir(x));
      const ep = os('ep' + k, tor, [s * 0.238, 0.36, -0.005], g(E)), b = os('bras' + k, tor, [s * 0.242, 0.352, -0.005], g(B)), a = os('av' + k, b, [0, -0.29, 0], g(A)); os('main' + k, a, [0, -0.268, 0], g(M)); this['bout' + k] = new THREE.Object3D(); this['bout' + k].position.set(s * 0.08, -0.4, 0); a.add(this['bout' + k]);
      const c = os('cuisse' + k, bas, [s * 0.092, -0.045, 0], g(C)), t = os('tibia' + k, c, [0, -0.445, 0], g(T)); os('pied' + k, t, [0, -0.42, -0.004], g(P));
      const ai = os('aile' + k, tor, [s * 0.14, 0.355, -0.165], null); Pl.forEach((p, i) => os('plume' + k + i, ai, [0, -i * 0.026, -0.012 * i], g(p)));
      ai.rotation.y = s * 0.25;
    }
    // flammes : cônes additifs, longueur réglée par la poussée
    this.uF = { uT: { value: 0 }, uP: { value: 0 } };
    const mf = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.uF, vertexShader: 'varying vec2 vUv; varying float vN; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalMatrix * normal; vN = abs(dot(n / max(length(n), 1e-4), normalize(p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 vUv; varying float vN; uniform float uT, uP; void main(){ float y = clamp(1. - vUv.y, 0., 1.), vn = clamp(vN, 0., 1.); float d = .82 + .18 * sin(y * 34. - uT * 70.); float a = pow(1. - y, 1.6) * pow(vn, 1.4) * d; vec3 c = mix(vec3(.12, .75, .85), vec3(1.5, 2.4, 2.2), pow(1. - y, 3.) * vn); gl_FragColor = vec4(c * a * (1.1 + 1.6 * uP), 1.); }' });
    this.flammes = []; const cone = (par, p, r, l, inc = 0) => { const g = new THREE.CylinderGeometry(r, r * 0.12, 1, 16, 1, true).translate(0, -0.5, 0), m = new THREE.Mesh(g, mf); m.position.set(...p); m.rotation.x = inc; m.userData.l = l; m.renderOrder = 5; par.add(m); this.flammes.push(m); };
    for (const s of [1, -1]) { cone(tor, [s * 0.126, 0.07, -0.187], 0.042, 1.25, 0.1); this.flammes.at(-1).rotation.z = s * 0.13; } for (const k of ['G', 'D']) { cone(O['tibia' + k], [0, -0.22, -0.097], 0.026, 0.55, 0.25); cone(O['pied' + k], [0, -0.095, -0.045], 0.024, 0.5); }
    this.p = {}; for (const o of OS) this.p[o] = [...(POSES.sol[o] ?? [0, 0, 0])]; this.ailes = 0; this.phase = 0; this.incl = 0; this.roulis = 0; this.haut = H; this.t = 0; this.vise = { G: 0, D: 0 }; this.recul = { G: 0, D: 0 }; this.vrille = 0; this.poussee = 0; this.qA = new THREE.Quaternion(); this.qB = new THREE.Quaternion();
  }
  /**
   * e : { mode: 'sol'|'vol'|'rapide'|'mort', vit (m/s au sol), avant, cote (vitesse locale, -1 à 1), monte, poussee 0-1, virage, pose ('larsen'|'garde'|null), choc (atterrissage 0-1), cible: Vector3|null, tir: bool, vu 0-1 }
   */
  update(dt, e) {
    this.t += dt; const t = this.t, base = e.choc > 0.12 ? POSES.accroupi : POSES[e.mode] ?? POSES.vol, sur = e.pose ? POSES[e.pose] : null, k = e.choc > 0.12 ? 26 : e.pose ? 16 : 9, O = this.os;
    const cib = {}; for (const o of OS) cib[o] = [...(sur?.[o] ?? base[o] ?? [0, 0, 0])]; let ailes = sur?.ailes ?? base.ailes, incl = 0, roulis = 0, haut = this.hanche;
    if (e.mode === 'sol' && !(e.choc > 0.12)) {
      const v = e.vit, c = borne(v / 9, 0, 1); this.phase += dt * (v < 0.3 ? 0 : 3.2 + v * 0.95); const s = Math.sin(this.phase), q = Math.cos(this.phase), a = borne(v / 5, 0, 1) * (0.55 + 0.45 * c);
      cib.cuisseG[0] += -s * a - 0.12 * a; cib.cuisseD[0] += s * a - 0.12 * a; cib.tibiaG[0] += Math.max(0, q) * 1.5 * a + 0.1 * a; cib.tibiaD[0] += Math.max(0, -q) * 1.5 * a + 0.1 * a; cib.piedG[0] += 0.3 * s * a; cib.piedD[0] -= 0.3 * s * a;
      if (!sur) { cib.brasG[0] += s * a * 0.9; cib.brasD[0] -= s * a * 0.9; cib.avG[0] -= 0.75 * a; cib.avD[0] -= 0.75 * a; } cib.torse[1] += s * 0.16 * a; cib.torse[0] += 0.2 * c; cib.tete[0] -= 0.14 * c; haut += -0.035 * a + Math.abs(q) * 0.05 * a; incl = 0.1 * c;
      if (v < 0.3) { cib.torse[0] += Math.sin(t * 1.7) * 0.012; cib.brasG[2] += Math.sin(t * 1.7) * 0.015; cib.brasD[2] -= Math.sin(t * 1.7) * 0.015; }
    } else if (e.mode === 'vol') {
      incl = borne(e.avant, -1, 1) * 0.55 + (e.choc > 0.12 ? 0.1 : 0); roulis = borne(e.cote, -1, 1) * 0.42; const m = e.monte; cib.cuisseG[0] += m > 0 ? 0.34 * m : 0.1 * m; cib.tibiaG[0] -= m > 0 ? 0.6 * m : 0; cib.cuisseG[0] += Math.sin(t * 1.3) * 0.05 + e.avant * 0.34; cib.cuisseD[0] += Math.sin(t * 1.1 + 1) * 0.05 + e.avant * 0.2; cib.brasG[0] += Math.sin(t * 1.5) * 0.05 + e.avant * 0.3; cib.brasD[0] += Math.sin(t * 1.4 + 2) * 0.05 + e.avant * 0.3; cib.tete[0] -= incl * 0.75; ailes += 0.3 * Math.abs(e.avant) + 0.06 * Math.sin(t * 2);
    } else if (e.mode === 'rapide') { incl = 1.36; roulis = e.virage; cib.tete[2] = -e.virage * 0.25; const f = Math.sin(t * 19) * 0.012; cib.brasG[2] += f; cib.brasD[2] -= f; ailes = 1 - 0.32 * e.poussee; } else if (e.mode === 'mort') { incl = -0.9; }
    if (e.choc > 0.12) haut -= 0.4 * Math.min(1, e.choc * 1.6);
    for (const o of OS) { const p = this.p[o], c = cib[o], b = O[o].rotation; for (let i = 0; i < 3; i++) p[i] = amorti(p[i], c[i], e.mode === 'sol' && !sur ? Math.max(k, 18) : k, dt); b.set(p[0], p[1], p[2]); }
    this.incl = amorti(this.incl, incl, 7, dt); this.roulis = amorti(this.roulis, roulis, 6, dt); this.haut = amorti(this.haut, haut, 18, dt); this.ailes = amorti(this.ailes, ailes, 8, dt);
    if (this.vrille !== 0) this.vrille -= Math.sign(this.vrille) * Math.min(Math.abs(this.vrille), dt * 15);
    O.corps.position.y = this.haut; O.corps.rotation.set(0, 0, 0); O.corps.rotateX(this.incl); O.corps.rotateY(-(this.roulis + this.vrille) * Math.sin(this.incl)); O.corps.rotateZ((this.roulis + this.vrille) * Math.cos(this.incl));
    // plumes : repliées le long du dos, déployées en éventail
    for (const [c, s] of [['G', 1], ['D', -1]]) { for (let i = 0; i < 4; i++) O['plume' + c + i].rotation.z = s * mele(-1.42 + i * 0.03, 0.5 - i * 0.36, this.ailes); O['ep' + c].rotation.set(this.p['bras' + c][0] * 0.35, 0, this.p['bras' + c][2] * 0.5); }
    // un bras se tend vers la cible
    this.groupe.updateMatrixWorld(true);
    for (const c of ['G', 'D']) {
      const v = this.vise[c] = amorti(this.vise[c], e.cible && e.tir && !e.pose ? 1 : 0, e.tir ? 22 : 7, dt); this.recul[c] = amorti(this.recul[c], 0, 14, dt); if (v < 0.01 || !(e.cible ?? this.derCible)) continue; if (e.cible) (this.derCible ??= V()).copy(e.cible);
      const b = O['bras' + c], loc = O.torse.worldToLocal(this.derCible.clone()).sub(b.position).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), loc); b.quaternion.slerp(q, v); const a = O['av' + c]; a.rotation.x = mele(a.rotation.x, -0.12 - this.recul[c] * 0.5, v);
    }
    const P = this.poussee = amorti(this.poussee, e.poussee, 9, dt), u = this.u; this.uF.uT.value = t; this.uF.uP.value = P;
    for (const f of this.flammes) { const l = f.userData.l * (0.06 + 1.25 * P) * (0.9 + 0.1 * Math.sin(t * 61 + f.id)); f.visible = P > 0.03; f.scale.set(0.8 + 0.35 * P, l, 0.8 + 0.35 * P); }
    u.uCanaux.value.set(0.25 + 1.3 * P, e.mode === 'mort' ? 0.05 : 1, 0.5 + 1.8 * Math.max(this.recul.G, this.recul.D) + (e.charge ?? 0) * 2.5, 1); u.uVu.value = amorti(u.uVu.value, e.mode === 'mort' ? 0 : e.vu ?? 0.4, e.vu > u.uVu.value ? 40 : 9, dt); u.uTouche.value = amorti(u.uTouche.value, 0, 9, dt);
  }
  /** Position du bout d'un canon, dans le monde. */
  canon(c, v) { return this['bout' + c].getWorldPosition(v); }
}
