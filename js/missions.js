// Le déroulé : la balance sur le toit, cinq vagues, une pièce à choisir entre chaque, puis la tournée sans fin.
import * as THREE from 'three';
import { V } from './outils.js';
import { LIEUX } from './ville.js';
import { BETES } from './essaim.js';

export const PIECES = [
  { cle: 'coque', nom: 'Coque renforcée', texte: '35 points de coque en plus, et une réparation complète tout de suite.', f: (J) => { J.bonus.coque += 35; J.coque = J.coqueMax; } },
  { cle: 'missiles', nom: 'Double rack', texte: 'Six missiles de plus en réserve.', f: (J) => { J.bonus.missiles += 6; J.missiles = J.missilesMax; } },
  { cle: 'cadence', nom: 'Médiator rapide', texte: 'Les canons tirent 30 % plus vite.', f: (J) => { J.bonus.cadence += 0.3; } },
  { cle: 'larsen', nom: 'Larsen soutenu', texte: "Le Larsen revient un quart plus vite.", max: 2, f: (J) => { J.bonus.larsen += 0.25; J.larsenT = 0; } },
  { cle: 'vitesse', nom: 'Turbine neuve', texte: 'Vol rapide poussé de 14 mètres par seconde.', max: 2, f: (J) => { J.bonus.vitesse += 14; } },
  { cle: 'degats', nom: 'Lampes poussées', texte: 'Canons, missiles et Larsen font 25 % de dégâts en plus.', f: (J) => { J.bonus.degats += 0.25; } },
];
const NIVEAU = { facile: { durete: 0.75, fragile: 0.6 }, normal: { durete: 1, fragile: 1 }, dur: { durete: 1.35, fragile: 1.4 } };

export class Missions {
  constructor(o) { Object.assign(this, o); this.anneaux = []; this.etape = null; this.vague = 0; this.attente = []; this.mO = new THREE.MeshStandardMaterial({ color: 0xc8743a, roughness: 0.28, metalness: 0.9, emissive: new THREE.Color(0.55, 0.2, 0.05) }); this.E.surMort = (b) => this.mort(b); this.E.surPhase = (p) => this.phase(p); this.E.surFin = () => this.dans(1.4, () => this.gagne()); this.E.surSac = (n) => { this.J.soigner(15); this.J.missiles = Math.min(this.J.missilesMax, this.J.missiles + 3); if (n === 3 || n === 1) this.V.dire(n === 3 ? 'Plus que trois poches.' : 'Une dernière poche et la cloche est nue.'); }; }
  /** Une action différée, en temps de jeu. */
  dans(t, f) { this.attente.push({ t, f }); }
  debut({ niveau, balance, tournee, commande = 'clavier' }) {
    this.commande = commande; this.nettoie(); this.N = NIVEAU[niveau]; this.niveau = niveau; this.points = 0; this.combo = 1; this.tC = 0; this.temps = 0; this.tues = 0; this.tournee = !!tournee; this.pris = {}; this.J.reinit(); this.J.fragile = this.N.fragile; this.ciel.menaceVoulue = 0; this.vague = 0; this.son.jouer('decollage');
    if (balance) this.balance(); else { this.V.dire(tournee ? 'Tournée sans fin. Je compte les morceaux, toi les monstres.' : "L'Essaim entre par le nord. Décolle, Elias.", 2); this.dans(2.4, () => this.lance(1)); this.H.objectif('En approche', "L'Essaim arrive."); }
  }
  nettoie() { this.E.vide(); this.A.vide(); this.attente = []; this.anneaux.forEach((a) => this.scene.remove(a.m)); this.anneaux = []; this.etape = null; this.H.buts = []; this.file = []; this.enCours = false; this.finie = false; }

  // ── la balance : on règle l'instrument avant le concert ──
  balance() {
    this.H.annonce('Balance', 'On règle avant de jouer.'); this.V.dire("Armure branchée. Je suis Octave. On fait la balance, puis on sauve la ville.", 2); const tac = document.body.classList.contains('tactile'), ici = (corps, main, doigts, clavier) => (this.commande === 'corps' ? corps : this.commande === 'main' ? main : tac ? doigts : clavier);
    this.etapes = [
      { titre: 'Décoller', texte: ici('Lève les deux bras, ou dis « décolle ».', 'Garde Monter, ou dis « décolle ».', 'Bouton Haut, ou dis « décolle ».', 'Espace, ou dis « décolle ».'), ok: () => this.J.mode !== 'sol' && this.J.p.y > 36.4 },
      { titre: 'Traverser les trois anneaux', texte: ici("Écarte les bras à l'horizontale. Penche-toi pour tourner.", 'Garde Gaz et incline le téléphone pour tourner.', 'Garde Gaz et pousse le manche. Ta vue donne la direction.', 'Garde Maj et Z. Ta vue donne la direction.'), debut: () => { this.V.dire('Joli. Maintenant plein gaz : trois anneaux, jusqu\'à la place.'); [[66, 66, 128], [68, 52, 40], [132, 44, 84]].forEach(([x, y, z], i, l) => { const m = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.42, 14, 72), this.mO), a = l[i - 1] ?? [0, 45, 168]; m.position.set(x, y, z); m.lookAt(x * 2 - a[0], y * 2 - a[1], z * 2 - a[2]); m.castShadow = true; this.scene.add(m); this.anneaux.push({ m, p: V(x, y, z).clone() }); }); }, ok: () => !this.anneaux.length },
      { titre: 'Abattre les éclaireurs', texte: ici("Tends une main vers l'écran, ou dis « feu ».", 'Garde Feu, ou dis « feu ».', 'Bouton Feu, ou dis « feu ».', 'Clic gauche, ou dis « feu ».'), debut: () => { this.V.dire('Trois éclaireurs. Les canons sont dans tes avant-bras.'); for (let i = 0; i < 3; i++) this.E.ajoute('frelon', this.E.auLarge(this.J.centre, 75, this.J.centre.y + 18)); this.son.jouer('avenue'); }, ok: () => this.E.vivants === 0 },
      { titre: 'Lancer les missiles', texte: ici('Tends les deux mains, puis ramène-les. Ou dis « lance les missiles ».', 'Garde Missiles pour verrouiller, puis relâche. Ou dis « lance les missiles ».', 'Garde Missiles pour verrouiller, puis relâche. Ou dis « lance les missiles ».', 'Dis « lance les missiles », ou garde le clic droit puis relâche.'), debut: () => { this.V.dire('En voilà quatre autres. Donne-moi un ordre : lance les missiles.'); for (let i = 0; i < 4; i++) this.E.ajoute('frelon', this.E.auLarge(this.J.centre, 95, this.J.centre.y + 22)); }, ok: () => this.E.vivants === 0 },
    ]; this.iE = -1; this.suite();
  }
  suite() { this.iE++; const e = this.etapes[this.iE]; if (!e) { this.etape = null; this.V.dire('Balance terminée. Le public arrive.', 1); this.memo.balance = true; this.garde(); this.H.objectif('Balance terminée'); this.dans(2.6, () => this.lance(1)); return; } this.etape = e; e.t = 0; this.H.objectif(e.titre, e.texte); e.debut?.(); this.son.valide(); }
  passe() { if (!this.etape) return false; this.anneaux.forEach((a) => this.scene.remove(a.m)); this.anneaux = []; this.H.buts = []; this.E.vide(); this.iE = 99; this.suite(); return true; }

  // ── vagues ──
  toits(n) { const l = this.ville.toits.filter((t) => t.y > 26 && t.y < 120 && t.l > 13 && t.p > 13 && Math.hypot(t.x - 60, t.z - 60) < 330 && Math.hypot(t.x - LIEUX.atelier.x, t.z - LIEUX.atelier.z) > 90 && !this.ville.repousse(V(t.x, t.y + 3.6, t.z), 2.6)), r = []; for (let k = 0; k < 400 && r.length < n; k++) { const t = l[Math.floor(Math.random() * l.length)]; if (t && r.every((o) => Math.hypot(o.x - t.x, o.z - t.z) > 120 - k * 0.2)) r.push(t); } return r; }
  lance(n) {
    this.vague = n; this.finie = false; this.debutV = { points: this.points, t: this.temps, trousses: this.J.trousses }; const t = this.tournee, k = t ? (n - 1) % 5 + 1 : n, tour = t ? Math.floor((n - 1) / 5) : 0; this.E.durete = this.N.durete * (1 + (t ? n - 1 : 0) * 0.09); const x = 1 + tour * 0.5, f = (type, nb, dt = 0) => { for (let i = 0; i < Math.round(nb * x); i++) this.file.push({ type, t: dt + i * 0.55 }); };
    const V1 = {
      1: ["L'avant-garde", 'Des Frelons. Ils brillent juste avant de tirer.', 'avenue', 0.05, () => { f('frelon', 5); f('frelon', 7, 13); }, "Frelons en vue. S'ils brillent, bouge."],
      2: ['Par les façades', 'Les Rampants grimpent aux murs et sautent.', 'pleingaz', 0.18, () => { f('rampant', 4); f('frelon', 4, 5); f('rampant', 5, 17); f('frelon', 3, 26); }, 'Ils montent par la rue. Prends de la hauteur, vise bas.'],
      3: ['Les Cocons', 'Quatre Cocons pondent sur les toits. Détruis-les.', 'avenue', 0.32, () => { for (const o of this.toits(4 + tour)) { const b = this.E.ajoute('cocon', V(o.x, o.y + 2.4, o.z)); b.att = 5 + Math.random() * 5; } f('frelon', 4, 3); f('rampant', 3, 16); }, 'Quatre Cocons sur les toits. Tant qu\'ils sont là, ça continue de naître.'],
      4: ["Le front d'orage", "Deux Raies au-dessus des tours. Le bouclier arrête leurs éclairs.", 'pleingaz', 0.6, () => { f('raie', 1); f('frelon', 5, 5); f('raie', 1, 14); f('rampant', 4, 18); f('frelon', 4, 28); }, "Deux Raies d'orage. Quand elles crépitent, bouclier."],
      5: ['Le Bourdon', 'Six poches sous le ventre. Crève-les, puis frappe le battant.', 'bourdon', 1, () => { const b = this.E.ajoute('bourdon', V(132, 210, 84)); b.entree = 5.5; if (tour) b.pv = b.pvMax *= 1 + tour * 0.4; }, 'Il est au-dessus de la place. Vise les poches roses.'],
    }[k];
    const [nom, texte, mus, orage, pose, mot] = V1; this.nom = nom; this.texte = texte; this.H.annonce(nom, t ? `Morceau ${n}` : `Vague ${n} sur 5`); this.H.objectif(nom, texte); this.son.jouer(mus); this.ciel.menaceVoulue = orage; this.ville.panique = true; pose(); this.V.dire(mot, 2); this.enCours = true; this.tV = 0; if (k === 5) this.son.glas(1);
  }
  phase(p) { if (p === 2) this.V.dire('Il bouge. Reste au-dessous de lui.', 2); if (p === 3) { this.V.dire('La cloche est nue. Le battant, Elias, tout dans le battant !', 2); this.H.objectif('Le Bourdon', 'Frappe le battant, sous la cloche.'); } }
  mort(b) {
    this.tues++; const p = Math.round(BETES[b.type].points * this.combo); this.points += p; this.H.gain(b.p, p, this.combo); this.tC = 5; this.serie = (this.serie ?? 0) + 1; this.combo = Math.min(5, 1 + Math.floor(this.serie / 3)); this.H.touche(true);
    if (b.type === 'cocon') { const n = this.E.l.filter((x) => x.type === 'cocon' && !x.mort).length; this.V.dire(n ? `Cocon détruit. Il en reste ${n}.` : 'Dernier Cocon. Nettoie ce qui vole encore.'); } else if (b.type === 'raie') this.V.dire('Une Raie au tapis.'); else if (this.serie === 9) this.V.dire('Neuf de suite. Tu tiens le tempo.', 0);
    if (b.type === 'bourdon') { this.son.couper(2.5); this.V.dire('Il tombe. Écarte-toi !', 2); for (const x of [...this.E.l]) if (x !== b && !x.mort) this.E.tue(x); this.finie = true; }
  }
  finVague() {
    this.enCours = false; this.finie = true; this.J.auto && this.V.dire('Terrain dégagé. Je te rends la main ?', 0); const J = this.J; J.coque = Math.min(J.coqueMax, J.coque + 35); J.trousses = Math.min(3, J.trousses + 1); J.missiles = J.missilesMax; this.points += 500; this.son.valide(); this.H.objectif('Vague repoussée', '35 points de coque rendus, une réparation de plus.'); this.H.annonce('Vague repoussée'); this.V.dire(['Propre. Souffle deux secondes.', 'Rue dégagée.', 'Ça applaudit aux fenêtres.', 'On garde ce tempo.'][this.vague % 4]);
    this.dans(2.8, () => { const l = PIECES.filter((p) => (this.pris[p.cle] ?? 0) < (p.max ?? 9)).sort(() => Math.random() - 0.5).slice(0, 3); this.choix = l; this.surChoix(l); });
  }
  prendre(i) { const p = this.choix?.[i - 1]; if (!p) return; this.choix = null; this.pris[p.cle] = (this.pris[p.cle] ?? 0) + 1; p.f(this.J); this.V.dire(p.nom + ', monté.', 2); this.dans(1.6, () => this.lance(this.vague + 1)); this.H.objectif('Prochaine vague', 'Reste en vol.'); }
  gagne() { this.enCours = false; if (this.tournee) { this.finVague(); return; } this.points += Math.max(0, Math.round((900 - this.temps) * 10)); this.ciel.menaceVoulue = 0; this.ville.panique = false; this.son.jouer('victoire'); this.V.dire('Silence dans la ville. Bien joué, Elias.', 2); this.memo.fini = true; this.record(); this.dans(3.4, () => this.surFin(true)); }
  perdu() { this.enCours = false; this.V.dire('Elias ? Je coupe les réacteurs. Reste avec moi.', 2); this.son.couper(1.5); this.record(); this.dans(2.8, () => this.surFin(false)); }
  /** Reprend la vague en cours, sans le score gagné dedans. */
  reprendre() { const n = Math.max(1, this.vague), b = this.J.bonus, d = this.debutV; this.nettoie(); this.points = d?.points ?? 0; this.combo = 1; this.serie = 0; this.J.reinit(); this.J.bonus = b; this.J.coque = this.J.coqueMax; this.J.missiles = this.J.missilesMax; this.J.trousses = 2; this.J.fragile = this.N.fragile; this.V.dire('On la refait. Depuis le début.', 2); this.dans(1.6, () => this.lance(n)); }
  record() { const k = this.tournee ? 'tournee' : 'score'; this.nouveau = this.points > (this.memo[k] ?? 0); if (this.nouveau) this.memo[k] = this.points; this.garde(); }

  update(dt) {
    this.temps += dt; const J = this.J, E = this.E; for (const a of [...this.attente]) { a.t -= dt; if (a.t <= 0) { this.attente.splice(this.attente.indexOf(a), 1); a.f(); } } if (this.tC > 0) { this.tC -= dt; if (this.tC <= 0) { this.combo = 1; this.serie = 0; } }
    if (J.mort) return;
    if (this.etape) {
      this.etape.t += dt; const a = this.anneaux[0]; this.H.buts = a ? [a.p] : []; this.anneaux.forEach((o, i) => { o.m.scale.setScalar(1 + (i ? 0 : 0.05 * Math.sin(this.temps * 5))); }); this.mO.emissiveIntensity = 1.2 + 1.6 * this.son.niveau(); if (a && a.p.distanceTo(J.centre) < 8.6) { this.scene.remove(a.m); this.anneaux.shift(); this.son.anneau(3 - this.anneaux.length); this.fx.etincelles(a.p, 26, { v: 20 }); } if (this.etape.t > 0.6 && this.etape.ok()) this.suite();
    }
    if (this.enCours) {
      this.tV += dt; this.file = this.file.filter((q) => { q.t -= dt; if (q.t > 0 || (E.vivants >= 13 && q.type !== 'raie')) return true; const p = q.type === 'rampant' ? E.auSol(J.centre) : q.type === 'raie' ? E.auLarge(J.centre, 230, 130) : E.auLarge(J.centre, 135, Math.max(48, J.centre.y + 14)); E.ajoute(q.type, p); return false; });
      const n = E.l.filter((b) => !b.mort).length + this.file.length; if (this.vague && !E.boss && this.tV > 1) { const t = this.nom === 'Les Cocons' ? E.l.filter((b) => b.type === 'cocon' && !b.mort).length : 0; this.H.objectif(this.nom, t ? `${t} Cocon${t > 1 ? 's' : ''} à détruire.` : n ? `${n} ennemi${n > 1 ? 's' : ''}. ${this.tV < 12 ? this.texte : ''}` : this.texte); }
      if (!n && !this.finie && this.tV > 1.5) this.finVague();
    }
    // les remarques d'Octave
    this.tR = (this.tR ?? 0) - dt; if (this.tR <= 0) { const r = J.coque / J.coqueMax; if (r < 0.28 && J.trousses && !this.ditBas) { this.ditBas = true; this.V.dire('Coque à ' + Math.ceil(J.coque) + '. Dis « répare-moi ».', 2); this.tR = 6; } else if (r > 0.5) this.ditBas = false; if (J.dehors && !this.ditHors) { this.ditHors = true; this.V.dire('Au-delà, il n\'y a que la mer. Demi-tour.', 1); this.tR = 8; } else if (!J.dehors) this.ditHors = false; }
  }
}
