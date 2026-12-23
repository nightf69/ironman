// Le chef d'orchestre : réglages, écrans, boucle de jeu, et la traduction des ordres d'Octave en actions.
import * as THREE from 'three';
import { V } from './outils.js';
import { Ciel } from './ciel.js';
import { Ville, LIEUX } from './ville.js';
import { Image } from './image.js';
import { Fx } from './fx.js';
import { Entrees } from './entrees.js';
import { Joueur } from './joueur.js';
import { BETES, Essaim } from './essaim.js';
import { Armes } from './armes.js';
import { Son } from './son.js';
import { Voix } from './voix.js';
import { Hud } from './hud.js';
import { Missions } from './missions.js';

const $ = (s) => document.querySelector(s), corps = document.body, param = new URLSearchParams(location.search), TEST = param.has('test');
const memo = (() => { try { return JSON.parse(localStorage.getItem('gerfaut') ?? '{}'); } catch { return {}; } })(), garde = () => { try { localStorage.setItem('gerfaut', JSON.stringify(memo)); } catch { /* navigation privée : rien n'est gardé */ } };
const TACTILE = param.has('tactile') || (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
const QUALITES = {
  basse: { ombre: 1024, ombreRayon: 150, pieces: false, details: false, arbres: 0.35, autos: 0.35, porteeAutos: 220, passants: 0, lissage: 0, halo: true, points: 1 },
  moyenne: { ombre: 2048, ombreRayon: 220, pieces: true, details: true, arbres: 0.65, autos: 0.65, porteeAutos: 330, passants: 1, lissage: 2, halo: true, points: 1 },
  haute: { ombre: 4096, ombreRayon: 300, pieces: true, details: true, arbres: 0.9, autos: 0.9, porteeAutos: 460, passants: 1, lissage: 4, halo: true, points: 1.5 },
};
const pas = (k, t) => { $('#ch-barre').style.transform = `scaleX(${k})`; if (t) $('#ch-texte').textContent = t; return new Promise((r) => setTimeout(r, 20)); };
const ecran = (e) => { corps.dataset.ecran = e; };

async function demarre() {
  if (TACTILE) corps.classList.add('tactile'); const son = new Son(), voix = new Voix(son); if (!param.has('sansmusique')) son.composer(TACTILE); await pas(0.08, 'On accorde les guitares'); await Promise.all(['500', '700', '800'].map((w) => document.fonts.load(w + ' 40px "Saira Extra Condensed"'))).catch(() => {});
  let r; try { r = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: false, powerPreference: 'high-performance' }); } catch { $('#ch-texte').textContent = 'Ce navigateur ne sait pas afficher la 3D (WebGL 2). Essaie Chrome, Edge ou Firefox à jour.'; return; }
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const devine = () => { if (TACTILE) return 'basse'; try { const g = r.getContext(), n = g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER); if (/swiftshader|llvmpipe|basic render/i.test(n)) return 'basse'; if (/rtx|radeon rx|rx \d{4}|apple m\d|arc a/i.test(n)) return 'haute'; } catch { /* le navigateur cache le nom de la carte */ } return 'moyenne'; };
  const nomQ = QUALITES[param.get('qualite')] ? param.get('qualite') : QUALITES[memo.qualite] ? memo.qualite : devine(), Q = QUALITES[nomQ];
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 5000); await pas(0.25, 'On monte la ville'); const ciel = new Ciel(r, scene, Q); await pas(0.4); const ville = new Ville(scene, Q); await pas(0.7, "On ouvre l'atelier");
  const image = new Image(r, scene, cam, Q), fx = new Fx(scene, Q); fx.son = son; const J = new Joueur(scene, ville, fx, son), E = new Essaim(scene, ville, fx, son), A = new Armes(scene, ville, E, fx, son); A.image = image; const H = new Hud(), I = new Entrees($('#scene')); if (TACTILE) { I.tactile = true; I.brancherTactile($('#tactile')); }
  const M = new Missions({ scene, ville, ciel, fx, son, E, A, J, H, V: voix, memo, garde });
  J.inverse = !!memo.inverse; son.vMus = memo.mus ?? 0.8; son.vFx = memo.fx ?? 0.9; voix.muette = memo.octave === false; let sens = memo.souris ?? 1, micro = memo.micro !== false && voix.dispo;

  // ── les ordres ──
  const impulsion = {}; let feu = 0, tEsq = 0; const proches = (type) => E.l.filter((b) => !b.mort && (!type || b.type === type)).sort((a, b) => a.p.distanceToSquared(J.centre) - b.p.distanceToSquared(J.centre));
  const mots = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'], dit = (n) => mots[n] ?? String(n), pluriel = (n, s) => `${n === 1 && s !== 'ennemi' ? 'un' : dit(n)} ${s}${n > 1 ? 's' : ''}`, cote = (p) => { const a = Math.atan2(-(p.x - J.centre.x), -(p.z - J.centre.z)) - J.yaw, b = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(b) < 0.5 ? 'devant toi' : Math.abs(b) > 2.5 ? 'derrière toi' : b > 0 ? 'sur ta gauche' : 'sur ta droite'; }, tire = (l) => l[Math.floor(Math.random() * l.length)], noms = (t) => ({ frelon: 'Frelon', rampant: 'Rampant', raie: 'Raie', cocon: 'Cocon', bourdon: 'Bourdon' })[t];
  const bouge = { monter: ['Je monte.', 'On prend de la hauteur.'], descendre: ['Je descends.'], avancer: ['En avant.'], reculer: ['Je recule.'], cotegauche: ['Décalage à gauche.'], cotedroit: ['Décalage à droite.'], gauche: ['À gauche.'], droite: ['À droite.'], demitour: ['Demi-tour.'], rapide: ['Plein gaz.', 'Accroche-toi.'], stationnaire: ['Stationnaire.', 'Je tiens la note.'], atterrir: ['Je te pose.'] };
  function ordre(o, texte) {
    const d = (t, p = 2) => voix.dire(Array.isArray(t) ? tire(t) : t, p); H.entendu(texte, true); son.ordre();
    if (etat === 'pause') { if (o.cle === 'reprendre' || o.cle === 'stationnaire' || o.cle === 'autooff') reprend(); return; } if (etat !== 'jeu') return; if (J.mort) return;
    switch (o.cle) {
      case 'missiles': { const c = o.type ? proches(o.type).filter((b) => b.p.distanceTo(J.centre) < 320) : A.cibles(J, 260); if (o.type && !c.length) { d(`Aucun ${noms(o.type)} à portée.`); break; } if (!c.length) { d('Je ne vois aucune cible à portée.'); break; } const n = A.salve(J, o.nb === 99 ? 99 : o.nb ?? Math.min(6, Math.max(3, c.length)), c); if (!n) d('Les racks sont vides. Laisse-moi recharger.'); else d(n === 1 ? 'Missile parti.' : [`${dit(n)[0].toUpperCase() + dit(n).slice(1)} missiles.`, `${dit(n)[0].toUpperCase() + dit(n).slice(1)} missiles en l'air.`]); break; }
      case 'tirer': feu = 4; { const c = proches(o.type)[0]; if (c && (!J.cible || o.type)) J.cible = c; } d(['Feu.', 'Canons ouverts.'], 1); break;
      case 'cessezfeu': feu = 0; J.auto = false; d('Cessez-le-feu.'); break;
      case 'bouclier': J.bouclierVoix = true; d(J.energie > 12 ? 'Bouclier levé.' : "Plus d'énergie pour le bouclier."); break; case 'bouclieroff': J.bouclierVoix = false; d('Bouclier baissé.'); break;
      case 'larsen': { if (J.larsenT > 0) { d(`Larsen dans ${dit(Math.ceil(J.larsenT))} secondes.`); son.vide(); break; } const c = proches(o.type)[0]; if (c && c.p.distanceTo(J.centre) < 75) J.viser(c.p, 0.1, 40); A.larsen(J); break; }
      case 'esquive': impulsion.esquive = true; tEsq = 1.5; break; case 'reparer': impulsion.repare = true; break;
      case 'cible': { const c = o.type ? proches(o.type)[0] : A.sous ?? A.cibles(J)[0]; if (c) { J.cible = c; d(`${BETES[c.type].nom} verrouillé${c.type === 'raie' ? 'e' : ''}, ${Math.round(c.p.distanceTo(J.centre))} mètres.`); } else d('Rien à verrouiller.'); break; } case 'ciblesuivante': { suivante(); d(J.cible ? BETES[J.cible.type].nom + '.' : 'Plus personne.'); break; } case 'lachecible': J.cible = null; d('Cible lâchée.'); break;
      case 'auto': J.auto = true; J.ordre = null; d(['Je prends les commandes.', 'Repose tes mains, je joue ce passage.']); break; case 'autooff': J.auto = false; J.ordre = null; d("L'armure est à toi."); break;
      case 'decoller': if (J.mode === 'sol') { J.decoller(); d(['Réacteurs allumés.', 'On quitte le sol.']); } else d('On vole déjà.'); break;
      case 'atelier': J.auto = false; J.ordonner('aller', { cible: V(LIEUX.atelier.x, LIEUX.atelier.y + 9, LIEUX.atelier.z + 12).clone(), dist: 5, poser: true }); d("Retour à l'atelier."); break; case 'place': case 'parc': case 'pont': { const l = LIEUX[o.cle]; J.auto = false; J.ordonner('aller', { cible: V(l.x, Math.max(45, l.y + 25), l.z).clone(), dist: 22 }); d(['Cap ' + { place: 'sur la place.', parc: 'sur le parc.', pont: 'sur le pont.' }[o.cle]]); break; }
      case 'gauche': case 'droite': if (tEsq > 0) { impulsion.dr = o.cle === 'gauche' ? -1 : 1; tEsq = 0; break; } // falls through
      case 'monter': case 'descendre': case 'avancer': case 'reculer': case 'cotegauche': case 'cotedroit': case 'demitour': case 'rapide': case 'stationnaire': case 'atterrir': J.auto = false; if (o.cle !== 'gauche' && o.cle !== 'droite' && o.cle !== 'demitour') { /* la cible reste suivie pendant le mouvement */ } else J.cible = null; J.ordonner(o.cle, { t: o.cle === 'rapide' ? 6 : o.cle === 'demitour' ? 1.6 : o.cle === 'stationnaire' ? 1 : 2.2 }); d(bouge[o.cle], 1); break;
      case 'rapport': { const l = proches(o.type); if (o.type) d(l.length ? `J'en compte ${dit(l.length)}. Le plus proche à ${Math.round(l[0].p.distanceTo(J.centre))} mètres, ${cote(l[0].p)}.` : `Aucun ${noms(o.type)}.`); else d(`Coque à ${Math.round(J.coque / J.coqueMax * 100)} pour cent, ${pluriel(Math.floor(J.missiles), 'missile')}. ${l.length ? `Il reste ${pluriel(l.length, 'ennemi')}, le plus proche ${cote(l[0].p)}.` : 'Ciel dégagé.'}`); break; }
      case 'musiquesuivante': { const t = son.suivante(); d(t ? `« ${t} ».` : 'Le disque suivant est encore en gravure.'); break; } case 'musiquecoupe': son.vMus = 0; son.regle(); d('Je coupe la musique.'); break; case 'musique': son.vMus = Math.max(0.8, memo.mus ?? 0.8); son.regle(); d('Je remets le disque.'); break; case 'musiqueplus': son.volume(0.2); d('Plus fort.'); break; case 'musiquemoins': son.volume(-0.2); d('Moins fort.'); break;
      case 'passer': if (M.passe()) break; d('Rien à passer.'); break; case 'pause': pause(); break; case 'aide': d('Missiles, feu, bouclier, Larsen, monte, demi-tour, rapport. Et pilote automatique si tu fatigues.'); break;
      case 'merci': d(['Je note. Je ressors ça au prochain réglage.', 'De rien. Regarde devant.']); break; case 'salut': d(['Je suis là. Réglé sur ta voix.', 'Bonsoir Elias. Belle lumière pour voler.']); break; case 'quies': d("Octave. J'étais une console de mixage. Tu m'as mis dans un casque."); break; case 'blague': d(["Comment sait-on qu'un batteur frappe à la porte ? Il accélère.", "J'en connais une sur le silence. Je la garde pour après."]); break;
      default: d('Compris.', 0);
    }
  }
  function suivante() { const l = A.cibles(J, 300, -1); if (!l.length) { J.cible = null; return; } const i = l.indexOf(J.cible); J.cible = l[(i + 1) % l.length]; J.auto = false; }
  voix.surOrdre = ordre; voix.surIncompris = (t) => { H.entendu(t, false); if (etat === 'jeu' && /\boctave\b/i.test(t)) voix.dire(['Je n\'ai pas compris. Redis-le autrement.', 'Plus court, s\'il te plaît.'][Math.floor(Math.random() * 2)], 0); }; voix.surTexte = (t) => { H.entendu(t, false); son.duck(0.45, 1.1); }; voix.surDire = (t, ms) => H.octave(t, ms); voix.surEtat = (e) => { H.micro(e, TACTILE); if (e === 'refuse' || e === 'sansmicro') $('#t-note').textContent = NOTE[e]; };
  const NOTE = { refuse: "Le micro est refusé. Tu peux l'autoriser dans la barre d'adresse, ou écrire les ordres avec la touche T.", sansmicro: 'Aucun micro trouvé. La touche T sert à écrire les ordres.' };
  A.surTouche = (b, m) => { if (!b.mort) H.touche(false, m < 0.4); }; J.surMort = () => { fx.explosion(J.centre, 2); ralenti = 0.35; M.perdu(); };

  // ── écrans ──
  let etat = 'titre', t = 0, ralenti = 1, arret = 0, avantPause = 'jeu';
  const jouer = () => { etat = 'jeu'; ecran('jeu'); I.vide(); I.actif = true; if (!TACTILE) I.demander(); };
  const libere = () => { I.actif = false; I.vide(); if (document.pointerLockElement) document.exitPointerLock(); };
  const pause = () => { if (etat !== 'jeu' && etat !== 'choix') return; avantPause = etat; libere(); fermeEcrit(); etat = 'pause'; ecran('pause'); son.silenceMoteur(); $('#g-mus').value = son.vMus * 100; $('#g-fx').value = son.vFx * 100; $('#g-souris').value = sens * 100; $('#g-inverse').checked = J.inverse; $('#g-octave').checked = !voix.muette; };
  const reprend = () => { if (etat !== 'pause') return; delete corps.dataset.aide; if (avantPause === 'choix') { etat = 'choix'; ecran('choix'); } else jouer(); };
  const titre = () => { libere(); M.nettoie(); J.reinit(); voix.taire(); voix.enChoix = null; etat = 'titre'; ecran('titre'); ciel.menaceVoulue = 0; ville.panique = false; son.jouer('decollage'); H.objectif(''); $('#b-tournee').hidden = !memo.fini; $('#r-balance').hidden = !memo.balance; const s = []; if (memo.score) s.push(`Meilleur score : ${memo.score.toLocaleString('fr-FR')}`); if (memo.tournee) s.push(`en tournée : ${memo.tournee.toLocaleString('fr-FR')}`); $('#t-note').textContent = s.length ? s.join(', ') + '.' : voix.dispo ? 'Le navigateur va demander le micro : accepte pour parler à Octave.' : 'Ce navigateur ne transcrit pas la voix. La touche T sert à écrire les ordres ; pour parler, prends Chrome ou Edge.'; };
  const pars = (tournee) => { son.ouvrir(); son.clic(); const v = (n) => document.querySelector(`input[name="${n}"]:checked`)?.value; memo.niveau = v('niveau'); micro = v('micro') === 'oui'; memo.micro = micro; garde(); if (micro) voix.ecouter(); else voix.arreter(); H.micro(voix.etat, TACTILE); jouer(); M.debut({ niveau: memo.niveau, balance: !tournee && (!memo.balance || v('balance') === 'oui'), tournee }); if (TACTILE) try { document.documentElement.requestFullscreen?.()?.catch?.(() => {}); screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* le téléphone garde sa barre */ } };
  $('#b-jouer').onclick = () => pars(false); $('#b-tournee').onclick = () => pars(true); $('#b-reprendre').onclick = () => { son.ouvrir(); reprend(); }; $('#b-titre').onclick = $('#b-fintitre').onclick = titre; $('#t-pause').onclick = pause; for (const b of ['#b-aide', '#b-aide2']) $(b).onclick = () => { corps.dataset.aide = '1'; $('[data-retour]').focus({ preventScroll: true }); $('#aide').scrollTop = 0; }; $('[data-retour]').onclick = () => delete corps.dataset.aide;
  I.surPerte = () => { if (etat === 'jeu') pause(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && etat === 'jeu') pause(); });
  $('#g-mus').oninput = (e) => { son.vMus = memo.mus = e.target.value / 100; son.regle(); garde(); }; $('#g-fx').oninput = (e) => { son.vFx = memo.fx = e.target.value / 100; son.regle(); garde(); }; $('#g-souris').oninput = (e) => { sens = memo.souris = e.target.value / 100; garde(); }; $('#g-inverse').onchange = (e) => { J.inverse = memo.inverse = e.target.checked; garde(); }; $('#g-octave').onchange = (e) => { voix.muette = !e.target.checked; memo.octave = e.target.checked; garde(); if (voix.muette) voix.taire(); };
  const coche = (n, v) => { const i = document.querySelector(`input[name="${n}"][value="${v}"]`); if (i) i.checked = true; }; coche('niveau', memo.niveau ?? 'normal'); coche('micro', micro ? 'oui' : 'non'); coche('qualite', nomQ); if (!voix.dispo) $('#r-micro').hidden = true; document.querySelectorAll('input[name="qualite"]').forEach((i) => { i.onchange = () => { memo.qualite = i.value; garde(); if (i.value !== nomQ) location.reload(); }; });
  addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); image.taille(); H.taille(); });
  // la musique du titre attend le premier geste, comme l'exige le navigateur
  addEventListener('pointerdown', () => { son.ouvrir(); }, { once: true });

  M.surChoix = (l) => { libere(); etat = 'choix'; ecran('choix'); voix.enChoix = l.map((p) => p.nom); const z = $('#c-cartes'); z.innerHTML = ''; $('#c-texte').textContent = TACTILE ? 'Octave a le temps de monter une pièce. Touche une carte ou dis son nom.' : 'Octave a le temps de monter une pièce. Appuie sur 1, 2 ou 3, clique, ou dis son nom.'; l.forEach((p, i) => { const b = document.createElement('button'); b.className = 'carte'; b.innerHTML = '<em></em><b></b><span></span>'; b.children[0].textContent = i + 1; b.children[1].textContent = p.nom; b.children[2].textContent = p.texte; b.onclick = () => prend(i + 1); z.append(b); }); voix.dire('Une pièce à monter. Laquelle ?', 2); son.silenceMoteur(); };
  const prend = (n) => { if (etat !== 'choix' || !M.choix?.[n - 1]) return; voix.enChoix = null; M.prendre(n); son.valide(); jouer(); }; voix.surChoix = prend;
  M.surFin = (ok) => { libere(); etat = 'fin'; ecran('fin'); $('#f-titre').textContent = ok ? 'La ville tient debout' : 'Armure à terre'; const n = M.vague; $('#f-texte').textContent = ok ? 'Le Bourdon est tombé sur la place. Octave a déjà commandé des cordes neuves.' : M.tournee ? `Tu es allé jusqu'au morceau ${n}.` : n ? `L'Essaim a tenu à la vague ${n} : ${M.nom}.` : 'La balance a mal tourné.'; const J0 = J.stats, min = Math.floor(M.temps / 60), s = Math.floor(M.temps % 60); $('#f-bilan').innerHTML = ''; for (const [a, b] of [['Score', M.points.toLocaleString('fr-FR') + (M.nouveau ? ' (record)' : '')], ['Ennemis abattus', M.tues], ['Précision des canons', J0.tires ? Math.round(J0.touches / J0.tires * 100) + ' %' : 'aucun tir'], ['Durée', `${min} min ${String(s).padStart(2, '0')}`]]) { const v = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; v.append(dt, dd); $('#f-bilan').append(v); } $('#b-encore').textContent = ok ? 'Partir en tournée sans fin' : 'Reprendre la vague'; $('#b-encore').onclick = () => { if (ok) pars(true); else { jouer(); M.reprendre(); } }; ralenti = 1; };

  // écrire un ordre
  const champ = $('#oc-champ'), form = $('#oc-ecrit'), ouvreEcrit = () => { I.vide(); I.saisie = true; form.classList.add('on'); champ.value = ''; champ.focus(); }, fermeEcrit = () => { if (!I.saisie) return; I.saisie = false; form.classList.remove('on'); champ.blur(); }; form.onsubmit = (e) => { e.preventDefault(); const s = champ.value.trim(); fermeEcrit(); if (s) voix.ecrit(s); }; champ.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') fermeEcrit(); }; champ.onblur = () => fermeEcrit();

  // ── la boucle ──
  function image1(dt) {
    t += dt; const e = I.lire(); e.sdx *= sens; e.sdy *= sens;
    if (e.pause) { if (etat === 'pause') reprend(); else pause(); } if (e.muet && etat !== 'titre') { const m = son.couperTout(); H.octave(m ? 'Son coupé.' : 'Son rétabli.', 900); if (m) voix.taire(); }
    if (etat === 'choix' && e.choix) prend(e.choix); if (e.micro && etat !== 'titre') { if (voix.active) voix.arreter(); else voix.ecouter(); H.micro(voix.etat, TACTILE); } if (e.ecrire && (etat === 'jeu' || etat === 'choix')) ouvreEcrit(); if (e.musique && etat === 'jeu') { const n = son.suivante(); if (n) H.octave(`« ${n} ».`, 1200); }
    if (etat === 'jeu') {
      if (arret > 0) { arret -= dt; dt *= 0.06; } else { ralenti += (1 - ralenti) * (1 - Math.exp(-(J.mort ? 0.4 : 3) * dt)); dt *= ralenti; } if (I.saisie) dt *= 0.12;
      if (feu > 0) { feu -= dt; e.tir = true; if (!E.vivants) feu = 0; else if (!J.cible) J.cible = proches()[0]; } tEsq -= dt; if (impulsion.esquive) { e.esquive = true; if (impulsion.dr) e.dr = impulsion.dr; } if (impulsion.repare) e.repare = true; impulsion.esquive = impulsion.repare = false; impulsion.dr = 0;
      if (e.verrou) { if (J.cible) { J.cible = null; } else J.cible = A.sous ?? A.cibles(J, 260, 0.2)[0] ?? A.cibles(J, 260)[0] ?? null; son.verrou(4); }
      if (e.repare && !J.mort) { if (J.trousses > 0 && J.coque < J.coqueMax) { J.trousses--; J.soigner(45); son.bouclier(true); voix.dire('Coque réparée.', 1); fx.etincelles(J.centre, 16, { c: [0.6, 3, 2.6], v: 6, g: -4 }); } else { son.vide(); voix.dire(J.trousses ? 'La coque est intacte.' : 'Plus de quoi réparer.', 1); } }
      J.update(dt, e, proches()[0]); if (e.autoMissile) { const c = A.cibles(J, 260); if (c.length) A.salve(J, 4, c); } if (e.larsen) { if (A.larsen(J)) arret = 0.07; } M.update(dt); E.update(dt, J); A.update(dt, e, J, cam); J.cadrer(cam, dt, image); fx.update(dt, cam);
    } else if (etat === 'titre') vitrine(dt); else if (etat === 'choix' || etat === 'fin') { J.cadrer(cam, dt * 0.2, image); fx.update(dt * 0.15, cam); }
    image.u.uVoile.value += ((etat === 'choix' || etat === 'fin' ? 0.28 : 0) - image.u.uVoile.value) * Math.min(1, dt * 6); if (etat !== 'jeu') { image.u.uMal.value *= 0.9; image.u.uVitesse.value *= 0.9; } image.u.uMenace.value = ciel.menace;
    ville.update(etat === 'pause' ? 0 : etat === 'choix' ? dt * 0.2 : dt, E.l.filter((b) => b.sol && !b.mort).map((b) => b.p), cam.position); ciel.update(etat === 'pause' ? 0 : dt, etat === 'titre' ? J.p : J.centre); cam.updateMatrixWorld(); if (etat === 'jeu') H.maj(dt, { J, E, A, cam, points: M.points, combo: M.combo, son });
  }
  /** L'écran titre : l'armure sur le toit, la caméra tourne lentement autour. */
  function vitrine(dt) { J.p.set(LIEUX.atelier.x, LIEUX.atelier.y, LIEUX.atelier.z + 12); const a = -0.95 + Math.sin(t * 0.11) * 0.2, d = 4.6; J.a.groupe.visible = true; J.a.groupe.position.copy(J.p); J.a.groupe.rotation.set(0, 2.55, 0); J.a.update(dt, { mode: 'sol', vit: 0, avant: 0, cote: 0, monte: 0, poussee: 0, virage: 0, pose: null, choc: 0, cible: null, tir: false, vu: son.niveau(), charge: 0 }); cam.position.set(J.p.x + Math.sin(a) * d, J.p.y + 0.85, J.p.z + Math.cos(a) * d); const g = innerWidth > innerHeight ? 1.45 : 0; cam.lookAt(J.p.x - Math.cos(a) * g, J.p.y + 1.35, J.p.z + Math.sin(a) * g); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } J.camInit = false; fx.ombre.visible = false; fx.bouclierOn = false; fx.update(dt, cam); }
  let avant = performance.now(); const boucle = () => { requestAnimationFrame(boucle); const m = performance.now(), reel = (m - avant) / 1000; avant = m; if (document.hidden) return; image1(Math.min(0.05, reel)); image.mesure(reel); image.rendre(Math.min(0.05, reel)); };
  await pas(0.86, "On accorde l'armure"); titre(); vitrine(0.016); ciel.update(0.016, J.p); ville.update(0.016, [], cam.position);
  // tout est dessiné une fois derrière l'écran de chargement : les matières sont prêtes, rien n'accroche au premier monstre
  const devant = cam.getWorldDirection(new THREE.Vector3()); Object.keys(BETES).forEach((b, i) => E.ajoute(b, cam.position.clone().addScaledVector(devant, 40 + i * 14))); fx.cone.visible = fx.bulle.visible = true; fx.explosion(cam.position.clone().addScaledVector(devant, 30), 1, { son: false }); fx.update(0.03, cam); image.rendre(0.016); E.vide(); fx.update(8, cam); /* l'explosion d'essai est finie avant l'écran titre */ fx.cone.visible = fx.bulle.visible = false; fx.secousse = 0; await pas(0.95, 'Dernier accord'); image.rendre(0.016); await pas(1); if (TEST) window.jeu = { J, E, A, M, H, I, son, voix, image, ciel, ville, cam, r, fx, image1, ordre: (s) => voix.ecrit(s), get etat() { return etat; }, pars, prend, pause, reprend, titre, scene }; H.micro(voix.etat, TACTILE); ecran('titre'); if (!param.has('main')) boucle(); window.pret = true;
}
demarre();
