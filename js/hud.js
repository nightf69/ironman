// L'affichage de vol : la façade d'un ampli autour de l'écran, un cadran de radio en guise de boussole, et le viseur dessiné par-dessus la scène.
import { V, angle, borne } from './outils.js';
import { BETES } from './essaim.js';

const $ = (s) => document.querySelector(s), leds = (el, n) => { el.innerHTML = '<s></s>'.repeat(n); return [...el.children]; };
const COUL = { frelon: '#ff7fb0', rampant: '#ffb35c', raie: '#c58bff', cocon: '#ff5a4d', bourdon: '#ff5a4d' }, IVOIRE = '#efe6d2', TURQ = '#63e2d2', LAMPE = '#ffb35c';

export class Hud {
  constructor() {
    this.coque = leds($('#v-coque i'), 24); this.energie = leds($('#v-energie i'), 24); this.coqueN = $('#v-coque em'); this.lar = $('#a-larsen'); this.mis = $('#a-missiles'); this.tro = $('#a-trousses'); this.c = $('#vise'); this.x = this.c.getContext('2d'); this.o = $('#ondes'); this.ox = this.o.getContext('2d'); this.touches = 0; this.marques = []; this.vals = {}; this.taille(); this.t = 0; this.buts = [];
  }
  taille() { const p = Math.min(2, devicePixelRatio || 1); this.c.width = innerWidth * p; this.c.height = innerHeight * p; this.p = p; }
  _txt(k, el, v) { if (this.vals[k] !== v) { this.vals[k] = v; el.textContent = v; } }
  _leds(k, l, n) { if (this.vals[k] === n) return; this.vals[k] = n; l.forEach((s, i) => s.classList.toggle('on', i < n)); }
  objectif(t, d = '') { this._txt('ot', $('#o-titre'), t); this._txt('od', $('#o-texte'), d); }
  annonce(t, d = '') { const a = $('#annonce'); a.children[0].textContent = t; a.children[1].textContent = d; a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); }
  octave(t, ms) { const e = $('#oc-texte'); e.textContent = t; e.classList.add('on'); clearTimeout(this.to); this.to = setTimeout(() => e.classList.remove('on'), ms + 900); }
  /** Niveau du micro, de 0 à 1 : le point grossit quand un son arrive. */
  oreille(k) { $('#oc-micro').firstElementChild.style.transform = `scale(${(1 + k * 1.3).toFixed(2)})`; }
  micro(etat, touche) { const T = { ouvre: 'Ouverture du micro', ecoute: "J'écoute", entend: "Je t'entends", coupe: touche ? 'Micro coupé' : 'Micro coupé, touche V', absent: touche ? '' : 'Touche T pour écrire un ordre', refuse: touche ? 'Micro refusé' : 'Micro refusé, touche T pour écrire', sansmicro: 'Aucun micro trouvé, touche T pour écrire', reseau: 'Reconnaissance injoignable, touche T pour écrire', muet: 'Je t\'entends, mais les mots n\'arrivent pas. Touche T pour écrire', occupe: 'Micro pris par un autre logiciel, touche T pour écrire' }; $('#oc-micro').dataset.e = etat; $('#oc-etat').textContent = T[etat] ?? ''; }
  entendu(t, fait) { const e = $('#oc-entendu'); e.textContent = t ? `« ${t.slice(-60)} »` : ''; e.classList.toggle('fait', !!fait); clearTimeout(this.te); this.te = setTimeout(() => { e.textContent = ''; }, 2600); }
  touche(mort, faible) { this.marques.push({ t: 0, mort, faible }); if (this.marques.length > 6) this.marques.shift(); }
  gain(p, pts, x) { this.pts ??= []; this.pts.push({ p: p.clone(), t: 0, s: '+' + pts + (x > 1 ? '  ×' + x : '') }); }

  maj(dt, { J, E, A, cam, points, combo, son }) {
    this.t += dt; const k = J.coque / J.coqueMax; this._leds('c', this.coque, Math.ceil(k * 24)); this._txt('cn', this.coqueN, String(Math.ceil(J.coque))); this._leds('e', this.energie, Math.round(J.energie / 100 * 24)); const bas = k < 0.3; if (this.vals.bas !== bas) { this.vals.bas = bas; $('#v-coque').classList.toggle('bas', bas); }
    if (this.vals.mm !== J.missilesMax) { this.vals.mm = J.missilesMax; this.vals.m = -1; this.lm = leds(this.mis, J.missilesMax); } this._leds('m', this.lm, Math.floor(J.missiles)); if (!this.lt) this.lt = leds(this.tro, 3); this._leds('t', this.lt, J.trousses); const l = Math.round((1 - J.larsenT / J.larsenMax) * 100) / 100; if (this.vals.l !== l) { this.vals.l = l; this.lar.style.setProperty('--k', l); this.lar.classList.toggle('pret', l >= 1); }
    this._txt('p', $('#s-points'), points.toLocaleString('fr-FR')); this._txt('cb', $('#s-combo'), combo > 1 ? '×' + combo : ''); const b = E.boss; if (this.vals.b !== !!b) { this.vals.b = !!b; $('#boss').classList.toggle('on', !!b); if (b) $('#b-nom').textContent = b.nom; } if (b) $('#b-barre').style.transform = `scaleX(${borne(b.pv / b.pvMax, 0, 1)})`;
    this.cadran(J, E, son); this.viseur(dt, J, E, A, cam);
  }
  /** Le cadran : le cap se lit comme une fréquence, chaque ennemi est une station. */
  cadran(J, E, son) {
    const x = this.ox, W = 920, H = 84; x.clearRect(0, 0, W, H); const vu = son.niveau(), g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(6,20,23,0)'); g.addColorStop(0.16, 'rgba(6,20,23,.55)'); g.addColorStop(0.84, 'rgba(6,20,23,.55)'); g.addColorStop(1, 'rgba(6,20,23,0)'); x.fillStyle = g; x.fillRect(0, 8, W, 60); const E0 = 2.1, px = (a) => W / 2 - (a / E0) * W; x.textAlign = 'center'; x.font = '700 32px "Saira Extra Condensed"';
    const al = (p) => Math.max(0, 1 - Math.abs(p - W / 2) / (W / 2)) ** 0.6; for (let i = 0; i < 48; i++) { const a = angle((-i / 48) * Math.PI * 2 - J.yaw), p = px(a); if (p < 0 || p > W) continue; x.globalAlpha = al(p); x.fillStyle = IVOIRE; const gd = i % 12 === 0, m = i % 4 === 0; if (gd) x.fillText('NESO'[i / 12], p, 40); else x.fillRect(p - 1, 18, 2, m ? 20 : 11); }
    const pose = (p, c, h, w) => { const a = angle(Math.atan2(-(p.x - J.centre.x), -(p.z - J.centre.z)) - J.yaw), q = borne(px(a), 14, W - 14); x.globalAlpha = Math.abs(a) > E0 / 2 ? 0.5 : 1; x.fillStyle = c; x.fillRect(q - w / 2, 66 - h, w, h); }; for (const b of E.l) if (!b.mort) { const D = b.p.distanceTo(J.centre); pose(b.p, COUL[b.type], borne(26 - D * 0.07, 8, 26) * (b.rayon > 3 ? 1.25 : 1), b.rayon > 3 ? 8 : 5); } for (const b of this.buts) pose(b, TURQ, 28, 5);
    x.globalAlpha = 1; x.fillStyle = LAMPE; x.fillRect(W / 2 - 1.5, 4, 3, 66); x.globalAlpha = 0.25 + vu * 0.75; x.beginPath(); x.arc(W / 2, 74, 4 + vu * 3, 0, 7); x.fill(); x.globalAlpha = 1;
  }
  viseur(dt, J, E, A, cam) {
    const x = this.x, W = innerWidth, H = innerHeight, cx = W / 2, cy = H / 2; x.setTransform(this.p, 0, 0, this.p, 0, 0); x.clearRect(0, 0, W, H); if (J.mort) return; const pr = (p) => { const q = V(p.x, p.y, p.z).applyMatrix4(cam.matrixWorldInverse), der = q.z > -0.3; q.applyMatrix4(cam.projectionMatrix); return { x: (q.x * 0.5 + 0.5) * W, y: (0.5 - q.y * 0.5) * H, der }; }, foc = H / 2 / Math.tan((cam.fov * Math.PI) / 360); x.lineWidth = 2; x.lineCap = 'round'; const ombre = (f) => { x.save(); x.strokeStyle = 'rgba(4,14,16,.55)'; x.lineWidth += 2.4; f(); x.restore(); f(); };
    // réticule : les deux branches d'un diapason, qui s'écartent quand on tire
    const s = A.sous ? 1 : 0; this.ec = (this.ec ?? 9) + ((J.a.recul.G + J.a.recul.D) * 5 + (s ? 7 : 10) - (this.ec ?? 9)) * Math.min(1, dt * 16); x.strokeStyle = s ? LAMPE : IVOIRE; const e = this.ec; ombre(() => { x.beginPath(); for (const k of [-1, 1]) { x.moveTo(cx + k * e, cy - 9); x.lineTo(cx + k * e, cy + 3); x.quadraticCurveTo(cx + k * e, cy + e + 1, cx + k * 2, cy + e + 3); } x.moveTo(cx, cy + e + 4); x.lineTo(cx, cy + e + 10); x.stroke(); }); x.fillStyle = s ? LAMPE : IVOIRE; x.beginPath(); x.arc(cx, cy, 1.7, 0, 7); x.fill();
    this.marques = this.marques.filter((m) => { m.t += dt; if (m.t > 0.24) return false; const r = 13 + m.t * 34, a = 1 - m.t / 0.24; x.globalAlpha = a; x.strokeStyle = m.mort ? '#ff5a4d' : m.faible ? 'rgba(200,205,205,.7)' : IVOIRE; x.lineWidth = m.mort ? 3.2 : 2; x.beginPath(); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { x.moveTo(cx + i * r, cy + j * r); x.lineTo(cx + i * (r + 7), cy + j * (r + 7)); } x.stroke(); x.globalAlpha = 1; return true; });
    // ennemis : repère discret, vie si entamée, crochets sur la cible suivie, losanges sur les verrous de missiles
    x.font = '600 13px Saira'; x.textAlign = 'center'; const hors = [];
    for (const b of E.l) {
      if (b.mort) continue; const q = pr(b.p), D = b.p.distanceTo(J.centre), r = Math.max(9, (b.rayon * foc) / Math.max(D, 1)); if (q.der || q.x < 10 || q.x > W - 10 || q.y < 10 || q.y > H - 10) { if (D < 140 || b.type === 'cocon' || b.type === 'bourdon' || b.type === 'raie') hors.push([b, q, D]); continue; }
      if (D > 34 && b.type !== 'bourdon') { x.fillStyle = COUL[b.type]; x.globalAlpha = 0.85; x.beginPath(); x.moveTo(q.x - 5, q.y - r - 12); x.lineTo(q.x + 5, q.y - r - 12); x.lineTo(q.x, q.y - r - 6); x.fill(); x.globalAlpha = 1; } if (b.pv < b.pvMax && b.type !== 'bourdon' && b.alerte > 0) { const w = borne(r * 1.6, 26, 90); x.fillStyle = 'rgba(6,20,23,.6)'; x.fillRect(q.x - w / 2, q.y - r - 20, w, 4); x.fillStyle = COUL[b.type]; x.fillRect(q.x - w / 2, q.y - r - 20, (w * b.pv) / b.pvMax, 4); }
      if (b === J.cible) { const R = Math.min(r + 9, H * 0.3); x.strokeStyle = LAMPE; x.lineWidth = 2; ombre(() => { x.beginPath(); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { x.moveTo(q.x + i * R, q.y + j * (R - 9)); x.lineTo(q.x + i * R, q.y + j * R); x.lineTo(q.x + i * (R - 9), q.y + j * R); } x.stroke(); }); x.fillStyle = LAMPE; x.fillText(`${BETES[b.type].nom}, ${Math.round(D)} m`, q.x, q.y + R + 17); } else if (b.type === 'cocon') { x.fillStyle = IVOIRE; x.fillText(Math.round(D) + ' m', q.x, q.y - r - 18); }
      const n = A.verrous.filter((v) => v === b).length; if (n) { x.strokeStyle = '#ff5a4d'; x.lineWidth = 2; const R = Math.min(r + 5, 60); ombre(() => { x.beginPath(); x.moveTo(q.x, q.y - R); x.lineTo(q.x + R, q.y); x.lineTo(q.x, q.y + R); x.lineTo(q.x - R, q.y); x.closePath(); x.stroke(); }); if (n > 1) { x.fillStyle = '#ff5a4d'; x.fillText('×' + n, q.x + R + 12, q.y + 4); } }
    }
    for (const b of this.buts) { const q = pr(b); if (q.der || q.x < 10 || q.x > W - 10 || q.y < 10 || q.y > H - 10) hors.push([{ type: null }, q, 0]); else { x.fillStyle = TURQ; x.fillText(Math.round(b.distanceTo(J.centre)) + ' m', q.x, q.y - 14); } }
    for (const [b, q, D] of hors.sort((a, c) => a[2] - c[2]).slice(0, 7)) { let dx = q.x - cx, dy = q.y - cy; if (q.der) { dx = -dx; dy = Math.abs(dy) + H * 0.3; } const a = Math.atan2(dy, dx), R = Math.min(W, H) * 0.4, px = cx + Math.cos(a) * R * 1.25, py = cy + Math.sin(a) * R, z = b.type ? borne(12 - D * 0.03, 7, 12) : 11; x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = b.type ? COUL[b.type] : TURQ; x.globalAlpha = 0.8; x.beginPath(); x.moveTo(z, 0); x.lineTo(-z * 0.6, z * 0.62); x.lineTo(-z * 0.25, 0); x.lineTo(-z * 0.6, -z * 0.62); x.fill(); x.restore(); }
    const c = J.dernierCoup; if (c && c.t > 0) { c.t -= dt * 1.1; const a = angle(Math.atan2(-(c.p.x - J.centre.x), -(c.p.z - J.centre.z)) - J.yaw), t = -Math.PI / 2 - a, R = Math.min(W, H) * 0.24; x.globalAlpha = borne(c.t * 1.4, 0, 1); x.strokeStyle = '#ff5a4d'; x.lineWidth = 7; x.beginPath(); x.arc(cx, cy, R, t - 0.26, t + 0.26); x.stroke(); x.globalAlpha = 1; }
    if (this.pts) this.pts = this.pts.filter((g) => { g.t += dt; if (g.t > 1) return false; const q = pr(g.p); if (!q.der) { x.globalAlpha = 1 - g.t; x.font = '700 24px "Saira Extra Condensed"'; x.fillStyle = LAMPE; x.fillText(g.s, q.x, q.y - 20 - g.t * 34); x.globalAlpha = 1; } return true; });
  }
}
