// La télécommande : relie le téléphone (qui filme le joueur ou se tient en main) ou la caméra du PC, fait répéter les gestes, puis tient le jeu au courant.
import { Corps, Manche, Pilote, piloter } from './corps.js';
import { Hote } from './lien.js';
import { Camera, dessiner } from './pose.js';
const $ = (s) => document.querySelector(s);
const CADRE = { personne: ['Place-toi devant la caméra', 'Je dois te voir de la tête aux hanches, bras compris.'], tete: ['Recule un peu', "Ta tête sort de l'image."], pres: ["Recule d'un pas", 'Tu es trop près pour que je voie tes bras.'], loin: ['Avance', "Tu es trop loin, tes bras sont trop petits à l'image."], hanches: ['Recule encore', "Tes hanches doivent entrer dans l'image."], bon: ['Parfait, ne bouge plus', ''] };
// dur : secondes à tenir. secours : ce qui s'affiche si le geste tarde à être lu.
const GESTES = [
  { court: 'Cadrage' },
  { court: 'Voler', titre: 'Écarte les bras', aide: "Comme des ailes. Bras à mi-hauteur, tu avances ; à l'horizontale, plein gaz.", secours: 'Tends bien les coudes, les mains loin du corps.', dur: 0.9, lu: (C) => C.gaz > 0.5 },
  { court: 'Tourner', titre: 'Penche-toi sur un côté', aide: "Le buste, comme à moto. L'armure tourne du même côté.", secours: 'Penche les épaules plus franchement, les pieds immobiles.', dur: 0.4, lu: (C) => Math.abs(C.vire) > 0.32 },
  { court: 'Tirer', titre: "Tends une main vers l'écran", aide: "Bras droit devant toi, à hauteur d'épaule. Le canon tire tant que tu tiens.", secours: 'Vise le téléphone (ou la caméra) avec la paume, coude tendu.', dur: 0.7, lu: (C) => C.tir },
  { court: 'Missiles', titre: 'Tends les deux mains', aide: 'Tiens la pose : les cibles se verrouillent. Ramène les mains, ils partent.', secours: "Les deux paumes vers la caméra, à hauteur d'épaule.", dur: 0.7, lu: (C) => C.missile },
  { court: 'Bouclier', titre: 'Poings près du visage', aide: 'Les coudes bas. Le bouclier renvoie les tirs.', secours: 'Rapproche encore les poings de tes joues.', dur: 0.7, lu: (C) => C.garde },
  { court: 'Larsen', titre: 'Écarte les mains, puis frappe', aide: "Une seule fois, devant la poitrine : c'est l'onde de choc.", secours: 'Écarte plus large, puis tape vite dans tes mains.', ev: 'larsen' },
];
const SAUT = ' Pour passer, lève les deux bras.';

export class Telecommande {
  static Pilote = Pilote;
  /** io : ecran(nom), etat(), pret(), choix(n), pause(), dit(texte), valide(), titre() */
  constructor(io, memo) { this.io = io; this.memo = memo; this.sorte = ''; this.C = null; this.n = 0; this.k = 0; this.x = $('#pip').getContext('2d'); this.v = $('#video'); }
  get actif() { return !!this.C; }
  /** Le téléphone est relié, ou la caméra tourne : on peut repartir sans repasser par les écrans de liaison. */
  get relie() { return this.sorte === 'cam' ? !!this.cam?.actif : !!this.hote?.relie && !!this.C; }
  arreter() { this.C = null; this.sorte = ''; this.cam?.fermer(); this.hote?.fermer(); this.hote = null; document.body.dataset.commande = 'clavier'; }

  // ── le téléphone ──
  telephone() {
    if (this.sorte === 'cam') this.arreter(); this.io.ecran('telephone'); if (this.hote) { if (this.relie) this.commencer(); return; } $('#tel-etat').textContent = 'Ouverture de la liaison'; $('#tel-code').textContent = '·····'; $('#tel-qr').replaceChildren();
    if (!window.Peer) { $('#tel-etat').textContent = "La liaison n'est pas disponible sur cette page. Ouvre le jeu depuis son adresse GitHub."; return; }
    this.hote = new Hote((e, d) => this.recoit(e, d)); this.hote.ouvrir();
  }
  async recoit(e, d) {
    if (e === 'ouvert') { $('#tel-code').textContent = d; const u = new URL('telephone.html', location.href), r = new URLSearchParams(location.search).get('relais'); u.search = ''; u.hash = ''; u.searchParams.set('c', d); if (r) u.searchParams.set('relais', r); this.adresse = u.href; const { default: qr } = await import('../vendor/qrcode.mjs'), q = qr(0, 'M'); q.addData(u.href); q.make(); $('#tel-qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('#tel-etat').textContent = 'En attente du téléphone'; }
    else if (e === 'relie') $('#tel-etat').textContent = 'Téléphone relié, il se prépare';
    else if (e === 'points') { if (d.main) { if (this.sorte === 'main') this.C.lire(d.main); } else if (this.sorte === 'corps') this.C.lire(d.wl, d.lm, d.asp, d.t); }
    else if (e === 'message') { if (d.startsWith('mode:')) this.brancher(d.slice(5)); else if (d.startsWith('choix:')) this.io.choix(+d.slice(6)); else if (d === 'pause') this.io.pause(); else if (d.startsWith('dit:')) this.io.dit(d.slice(4).slice(0, 160)); }
    else if (e === 'perdu') { this.C?.vide(); $('#tel-etat').textContent = 'Téléphone déconnecté, il va réessayer'; if (this.io.etat() === 'reperes') this.io.ecran('telephone'); }
    else if (e === 'erreur') { $('#tel-etat').textContent = d + ' Vérifie la connexion, ou prends la caméra du PC.'; if (!this.hote?.relie) { this.hote?.fermer(); this.hote = null; } }
  }
  brancher(sorte) { const deja = this.sorte === sorte && this.C; this.sorte = sorte; document.body.dataset.commande = sorte; if (!deja) this.C = sorte === 'main' ? new Manche() : new Corps(); this.io.valide(); if (this.io.etat() === 'telephone') this.commencer(); else this.surEcran(this.io.etat()); }

  // ── la caméra du PC ──
  async webcam() {
    if (this.sorte === 'cam' && this.relie) { this.commencer(); return; } this.arreter(); this.io.ecran('reperes'); this.dire('Caméra', 'Ouverture de la caméra', "Autorise l'accès quand le navigateur le demande."); $('#rep-passer').hidden = true; this.n = -1;
    try { this.cam ??= new Camera(this.v, (d) => { if (this.sorte === 'cam') this.C?.lire(d.wl, d.lm, d.asp, d.t); }); await this.cam.ouvrir({}); this.dire('Caméra', 'Préparation de la lecture du corps', 'Quelques secondes la première fois.'); await this.cam.demarrer('full'); if (this.io.etat() !== 'reperes') { this.cam.fermer(); return; } this.sorte = 'cam'; this.C = new Corps(); document.body.dataset.commande = 'corps'; this.commencer(); }
    catch (e) { console.warn(e); this.cam?.fermer(); this.dire('Caméra', "La caméra ne s'ouvre pas", e.name === 'NotAllowedError' ? "L'accès est refusé. Autorise la caméra dans la barre d'adresse, puis réessaie." : e.name === 'NotFoundError' ? 'Aucune caméra trouvée. Le téléphone peut la remplacer.' : e.message === 'camera-absente' ? "Ce navigateur ne donne pas accès à la caméra." : String(e.message || e)); }
  }

  // ── répétition des gestes ──
  commencer() { if (this.sorte === 'main') { this.io.pret(); return; } this.io.ecran('reperes'); this.n = 0; this.k = 0; this.fini = false; this.der = ''; $('#rep-passer').hidden = !this.memo.gestes; const z = $('#rep-pas'); z.replaceChildren(); for (const g of GESTES) { const d = document.createElement('div'); d.append(document.createElement('i'), g.court); z.append(d); } this.marquer(); this.C.prendre(); }
  dire(e, t, a) { const c = e + t + a; if (this.der === c) return; this.der = c; $('#rep-etape').textContent = e; $('#rep-titre').textContent = t; $('#rep-aide').textContent = a; }
  marquer() { [...$('#rep-pas').children].forEach((d, i) => { d.className = i < this.n ? 'fait' : i === this.n ? 'ici' : ''; }); }
  finir() { if (this.fini) return; this.fini = true; this.memo.gestes = true; this.dire('Prêt', 'Armure branchée', "Lève les deux bras pour décoller."); $('#rep-barre').style.transform = 'scaleX(1)'; setTimeout(() => { if (this.io.etat() === 'reperes') this.io.pret(); }, 1100); }
  repeter(dt) {
    const C = this.C; if (!C || this.n < 0 || this.fini) return; const g = GESTES[this.n], ev = C.prendre();
    if (!this.n) { this.dire('Cadrage', ...(CADRE[C.vu && C.frais ? C.cadre : 'personne'])); this.k = C.vu && C.cadre === 'bon' ? this.k + dt / 1.2 : Math.max(0, this.k - dt * 2); }
    else { if (ev.bras) { this.finir(); return; } this.depuis += dt; this.dire(`Geste ${this.n} sur ${GESTES.length - 1}`, g.titre, (this.depuis > 9 ? g.secours : g.aide) + SAUT); if (g.ev) { if (ev[g.ev]) this.k = 1; } else this.k = g.lu(C) ? this.k + dt / g.dur : Math.max(0, this.k - dt * 0.7); }
    $('#rep-barre').style.transform = `scaleX(${Math.min(1, this.k)})`; if (this.k >= 1) { this.n++; this.k = 0; this.depuis = 0; this.io.valide(); this.vibre(40); $('#rep-passer').hidden = false; this.marquer(); if (this.n >= GESTES.length) this.finir(); }
    const v = $('#rep-vue'), x = v.getContext('2d'); if (C.lm) dessiner(x, v.width, v.height, this.sorte === 'cam' ? this.v : null, { lm: C.lm, asp: C.asp }, { miroir: true, fond: this.sorte === 'cam' }); else x.clearRect(0, 0, v.width, v.height); $('#rep-info').textContent = C.vu ? C.geste : '';
  }

  // ── pendant la partie ──
  vibre(ms) { if (this.sorte === 'main') this.hote?.dire('v' + Math.round(ms)); }
  /** Les menus se choisissent aussi avec les bras, ou sur le téléphone tenu en main. */
  surEcran(e, cartes) { if (cartes) this.cartes = cartes; if (e === 'jeu') this.hote?.dire('jeu'); if (this.sorte !== 'main') return; const m = e === 'choix' ? { titre: 'Une pièce à monter', choix: this.cartes ?? [] } : e === 'pause' ? { titre: 'Pause', choix: ['Reprendre'] } : e === 'fin' ? { titre: $('#f-titre').textContent, choix: [$('#b-encore').textContent] } : null; this.hote?.dire('menu:' + (m ? JSON.stringify(m) : '')); }
  menus(etat, dt) {
    const C = this.C; if (!C || this.sorte === 'main') return; const ev = C.prendre(); if (etat === 'choix') { const c = C.carte, z = $('#c-cartes').children; for (let i = 0; i < z.length; i++) z[i].style.setProperty('--k', c.n === i + 1 ? c.k : 0); this.attente = (this.attente ?? 0) + dt; if (c.k >= 1 && this.attente > 1.2) { c.k = 0; this.attente = 0; this.io.choix(c.n); } } else { this.attente = 0; if (ev.bras && (etat === 'pause' || etat === 'fin')) this.io.choix(1); }
  }
  jouer(e, J, A, dt, but) {
    const C = this.C; if (!C) return; piloter(C, e, J, A, dt, but); const corps = this.sorte !== 'main', absent = !C.vu || !C.frais; this.perdu = absent ? (this.perdu ?? 0) + dt : 0;
    const al = this.perdu > 0.8 ? (!C.frais ? (this.sorte === 'cam' ? 'La caméra ne répond plus' : "Le téléphone n'envoie plus rien") : 'Je ne te vois plus') : corps && C.cadre === 'pres' ? 'Recule un peu' : corps && C.cadre === 'tete' ? "Ta tête sort de l'image" : ''; if (al !== this.al) { this.al = al; $('#alerte').textContent = al; } if (this.perdu > 3.5) { this.perdu = 0; this.io.pause(); }
    if (corps) { const v = $('#pip'); if (C.lm && C.vu) dessiner(this.x, v.width, v.height, null, { lm: C.lm, asp: C.asp }, { miroir: true, fond: false }); else this.x.clearRect(0, 0, v.width, v.height); if (C.geste !== this.gAff) { this.gAff = C.geste; $('#pip-geste').textContent = C.geste; } }
  }
}
