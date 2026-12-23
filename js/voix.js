// Les ordres à la voix et les réponses d'Octave. La reconnaissance vient du navigateur (Chrome, Edge, Safari) ; la touche T permet d'écrire le même ordre.
export const plat = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
const NB = { un: 1, une: 1, le: 1, deux: 2, de: 0, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, seize: 16, vingt: 20, toute: 99, toutes: 99, tous: 99, tout: 99 };
const TYPES = [['frelon', /\bfr[eo]lons?\b|\bguepes?\b|\binsectes?\b/], ['rampant', /\brampant\w*\b|\barraignees?\b|\bcrabes?\b/], ['raie', /\braies?\b|\brays?\b|\braids?\b/], ['cocon', /\bcocons?\b|\bnids?\b|\boeufs?\b/], ['bourdon', /\bbourdons?\b|\bboss\b|\bcloche\b|\ble gros\b/]];

// L'ordre compte : les tournures longues d'abord. Un passage reconnu est retiré, le reste de la phrase est relu.
const ORDRES = [
  ['cessezfeu', /\b(cess\w+|halte|arret\w+)( de| le)* (feu|tir\w*|canons?)\b/], ['musiquecoupe', /\b(coupe|arrete|stoppe|eteins)\w*( moi)?( la| le| cette)* (musique|son|morceau)\b|\bsilence\b/], ['musiquesuivante', /\b(musique|morceau|chanson|piste|titre) suivante?\b|\b(change|autre)( de| la| une| un)* (musique|morceau|chanson|piste|disque)\b/],
  ['musiqueplus', /\b(monte|augmente|pousse)\w*( un peu)?( le| la)* (son|volume|musique)\b|\bplus fort\b/], ['musiquemoins', /\b(baisse|diminue)\w*( un peu)?( le| la)* (son|volume|musique)\b|\bmoins fort\b/], ['musique', /\b(remets?|mets?|lance|envoie|joue)\w*( moi)?( la| le| de la| du| un)* (musique|son|rock|morceau)\b/],
  ['bouclieroff', /\b(baisse|coupe|enleve|desactive|retire|lache|range|arrete)\w*( le| ton| mon)* boucliers?\b/], ['bouclier', /\bboucliers?\b|\bprotege\w*( moi| nous)?\b|\bprotection\b/],
  ['lachecible', /\b(lache|oublie|annule|deverrouille)\w*( la| le| cette)*( cible| verrou\w*)?\b/], ['ciblesuivante', /\b(cible|ennemi|monstre) suivante?\b|\b(change|autre)( de| une)* cible\b/],
  ['larsen', /\blarsen\w*\b|\bl ?arsen\w*\b|\blar ?s[ae]n\w*\b|\bondes?( de choc| sonore)?\b|\bfeed ?back\b|\bsature\b|\ba fond les amplis\b/], ['missiles', /\bmissil\w*\b|\bmissives?\b|\bmi ciel\b|\broquettes?\b|\btorpilles?\b/],
  ['autooff', /\b(je )?(reprends?|reprend)( les commandes| la main| le controle)\b|\b(mode |pilotage )?manuel\b|\brends? moi( les commandes| la main)?\b/], ['auto', /\b(pilot\w+|mode) auto\w*\b|\boccupe toi (en|d eux|des monstres)\b|\bprends?( les commandes| la main| le relais)\b|\battaqu\w+\b|\bbats toi\b|\bdefends?\b/],
  ['demitour', /\bdemi ?tours?\b|\bretourne toi\b|\bderriere( toi| moi| nous)?\b/], ['cotegauche', /\b(decale\w*|glisse|pas|ecarte\w*|strafe)( toi)?( un peu)?( a| sur| de| la| ta| cote)* gauche\b/], ['cotedroit', /\b(decale\w*|glisse|pas|ecarte\w*|strafe)( toi)?( un peu)?( a| sur| de| la| ta| cote)* droite\b/], ['gauche', /\bgauche\b/], ['droite', /\bdroite\b/],
  ['atelier', /\batelier\b|\b(rentre|retourne)\w*( a la maison| a la base)?\b|\ba la (base|maison)\b/], ['place', /\b(a|vers|sur) la place\b/], ['parc', /\b(au|vers le|sur le) parc\b/], ['pont', /\b(au|vers le|sur le) pont\b/],
  ['decoller', /\bdecoll\w*\b|\benvole\w*( toi| nous)?\b|\ben l air\b|\ballume les reacteurs\b/], ['atterrir', /\batt?err?i\w*\b|\ba terre\b|\bpose\w*( toi| nous)\b|\bau sol\b/], ['rapide', /\bplein(s|e)?( les)? gaz\b|\bplein gaz\b|\b(pleine )?vitesse( max\w*)?\b|\bacceler\w*\b|\bfonce\w*\b|\bturbo\b|\bplus vite\b|\bpleine puissance\b/],
  ['monter', /\bmont(e|es|er|ez|ons)\b|\bplus haut\b|\bgrimpe\w*\b|\bprends? de l altitude\b|\ben haut\b/], ['descendre', /\bdescen\w*\b|\bplus bas\b|\ben bas\b/], ['reculer', /\brecul\w*\b|\b(marche|en) arriere\b/], ['avancer', /\bavanc\w*\b|\btout droit\b|\ben avant\b/],
  ['esquive', /\besquiv\w*\b|\bevit\w*\b|\btonneau\b|\bvrille\b|\battention\b/], ['reparer', /\brepar\w*\b|\bsoign\w*\b|\btrousse\b|\bdepann\w*\b/], ['cible', /\bverrouill\w*\b|\bcibl\w*\b|\bvis(e|er|ez)\b|\blocke?\b/],
  ['tirer', /\bfeu\b|\btir(e|er|ez|es)\b|\bcanons?\b|\bcanarde\b|\ballume (le|la|les)\b|\bdetruis\b/], ['rapport', /\brapport\b|\bstatuts?\b|\bsituation\b|\betat\b|\bcombien\b|\bou sont\b|\bou est\b|\bradar\b/],
  ['pause', /\bpause\b/], ['stationnaire', /\bstop\b|\barret\w*( toi)?\b|\bfreine\w*\b|\bstationnaire\b|\bstabilis\w*\b|\bsur place\b|\bhalte\b|\bbouge plus\b/], ['reprendre', /\breprends?\b|\bcontinue\b|\bc est reparti\b/], ['passer', /\b(passe|saute)\w*( la| le| cette)*( balance| tutoriel| intro\w*)?\b/],
  ['aide', /\baide( moi)?\b|\bque sais tu faire\b|\bquels? ordres?\b|\bcommandes\b/], ['merci', /\bmerci\b|\bbravo\b|\bbien joue\b/], ['salut', /\bbonjour\b|\bbonsoir\b|\bsalut\b|\btu es la\b|\btu m entends\b/], ['blague', /\bblague\b|\braconte\b|\bfais moi rire\b/], ['quies', /\bqui es tu\b|\btu es qui\b/],
];
const CHOIX = [[1, /\bpremi\w+\b|\bun\b|\bune\b|\b1\b|\ba gauche\b/], [2, /\bdeuxi\w+\b|\bsecond\w*\b|\bdeux\b|\b2\b|\bmilieu\b/], [3, /\btroisi\w+\b|\btrois\b|\b3\b|\bderni\w+\b|\ba droite\b/]];

/** Traduit une phrase en liste d'ordres. */
export function comprendre(phrase) {
  let t = ' ' + plat(phrase) + ' '; const t0 = t, r = []; for (const [cle, re] of ORDRES) { const g = new RegExp(re.source, 'g'); let m; const l = []; while ((m = g.exec(t))) { if (!m[0].length) break; l.push({ cle, i: m.index, n: m[0].length }); } for (const q of l) { t = t.slice(0, q.i) + '#'.repeat(q.n) + t.slice(q.i + q.n); r.push(q); } }
  const type = TYPES.find(([, re]) => re.test(t0))?.[0];
  for (const q of r) { q.type = type; if (q.cle === 'missiles') { const av = t0.slice(0, q.i).trim().split(' ').slice(-4); let n = null; for (const w of av) if (/^\d+$/.test(w)) n = +w; else if (NB[w] && !(w === 'le')) n = NB[w]; if (/\btous?\b|\btoute\b|\bbalance tout\b|\bmaximum\b/.test(t0.slice(0, q.i + q.n + 14))) n = 99; q.nb = n; } }
  if (!r.length && type) r.push({ cle: 'cible', i: 0, n: 0, type }); // « le bourdon » seul désigne une cible
  return r.sort((a, b) => a.i - b.i).filter((o, i, l) => !i || l[i - 1].cle !== o.cle);
}
export const choisir = (phrase, noms = []) => { const t = plat(phrase); for (let i = 0; i < noms.length; i++) if (plat(noms[i]).split(' ').some((w) => w.length > 3 && t.includes(w))) return i + 1; return CHOIX.find(([, re]) => re.test(t))?.[0] ?? 0; };

export class Voix {
  constructor(son) {
    this.son = son; this.R = window.SpeechRecognition ?? window.webkitSpeechRecognition; this.dispo = !!this.R; this.active = false; this.etat = this.dispo ? 'coupe' : 'absent'; this.fait = new Map(); this.dernierTexte = ''; this.parle = null; this.muette = false; this.synth = window.speechSynthesis ?? null; const v = () => this.choisirVoix(); v(); this.synth?.addEventListener?.('voiceschanged', v);
  }
  choisirVoix() { const l = (this.synth?.getVoices?.() ?? []).filter((v) => /^fr/i.test(v.lang)); const note = (v) => (/fr[-_]FR/i.test(v.lang) ? 4 : 0) + (/henri|thomas|paul|nicolas|jacques|claude|remy|male|homme/i.test(v.name) ? 6 : 0) + (/natural|neural|premium|enhanced|online/i.test(v.name) ? 5 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/eloquence|espeak|compact/i.test(v.name) ? -4 : 0); this.voixFr = l.sort((a, b) => note(b) - note(a))[0] ?? null; }
  _etat(e, m) { this.etat = e; this.surEtat?.(e, m); }
  /** À appeler depuis un clic ou une touche : le navigateur demande alors le micro. */
  async ecouter() {
    if (!this.dispo) { this._etat('absent'); return; } this.active = true; if (this.r || this.ouvre) return;
    if (this.oreille?.mesurable && !this.oreille.ouverte) { this.ouvre = true; this._etat('ouvre'); const e = await this.oreille.ouvrir(); this.ouvre = false; if (e) { this.active = false; this._etat(e); return; } if (!this.active) { this.oreille.fermer(); this._etat('coupe'); return; } if (this.r) return; }
    let avecPiste = false; const r = this.r = new this.R(); r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onstart = () => { this.fait = new Map(); this._etat('ecoute'); }; r.onspeechstart = () => this._etat('entend'); r.onspeechend = () => this._etat('ecoute');
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) { const q = e.results[i]; this.recu(i, q[0].transcript, q.isFinal); } };
    r.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') this.erreur = e.error; if (this.r === r && avecPiste && ['audio-capture', 'network', 'language-not-supported', 'service-not-allowed'].includes(e.error)) { this.oreille.sansPiste = true; return; } if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { this.active = false; this.dispo = e.error !== 'service-not-allowed'; this._etat('refuse'); } else if (e.error === 'audio-capture') { this.active = false; this._etat('sansmicro'); } else if (e.error === 'network') { this.rate = (this.rate ?? 0) + 1; if (this.rate > 2) { this.active = false; this._etat('reseau'); } } else if (e.error === 'language-not-supported') { this.active = false; this._etat('absent'); } };
    r.onend = () => { this.r = null; if (this.active) setTimeout(() => this.active && this.ecouter(), 250 + (this.rate ?? 0) * 600); else if (['ecoute', 'entend', 'ouvre'].includes(this.etat)) this._etat('coupe'); };
    const piste = this.oreille?.piste; // Chrome récent accepte le micro choisi ; les autres ignorent l'argument et prennent celui du système
    try { if (piste) { try { r.start(piste); avecPiste = true; } catch { this.oreille.sansPiste = true; r.start(); } } else r.start(); } catch { this.r = null; this.active = false; this._etat('refuse'); }
  }
  /** Coupe et reprend l'écoute, par exemple avec un autre micro. */
  relancer() { if (this.r) { try { this.r.abort(); } catch { /* onend relance */ } } else this.ecouter(); }
  arreter() { this.active = false; this.oreille?.fermer(); try { this.r?.stop(); } catch { /* déjà arrêté */ } this._etat(this.dispo ? 'coupe' : 'absent'); }
  /** Un résultat, provisoire ou final. On agit dès que la phrase ne bouge plus, sans attendre la fin officielle. */
  recu(i, texte, final) {
    const p = plat(texte); if (!p) return; this.erreur = ''; this.rate = 0; /* seul un mot reçu prouve que le service répond : dans Brave et Opera, il démarre puis lâche */ this.oreille?.texte(); if (this.etat === 'muet') this._etat('ecoute'); if (this.echo(p)) return; if (this.surTexte?.(texte.trim(), final) === false) return; clearTimeout(this.td); const go = () => this.traiter(i, texte, final); if (final) go(); else this.td = setTimeout(go, 190);
  }
  /** Le micro entend aussi Octave : ses propres mots ne sont pas des ordres. */
  echo(p) { const q = this.parle; if (!q || performance.now() > q.fin) return false; const m = p.split(' '), n = m.filter((w) => q.mots.has(w)).length; return n / m.length >= 0.7; }
  traiter(i, texte, final) {
    if (this.enChoix) { const n = choisir(texte, this.enChoix); if (n && this.cleChoix !== i + ':' + n) { this.cleChoix = i + ':' + n; this.surChoix?.(n); this.fait.set(i, new Map(comprendre(texte).map((o) => [o.cle, 9]))); return; } }
    // certains téléphones renvoient la même phrase, rallongée, sous un nouveau numéro
    const p = plat(texte), t = performance.now(); let F = this.fait.get(i); if (!F) { F = this.dernier && t - this.dernier.t < 2600 && p.startsWith(this.dernier.p) ? this.dernier.F : new Map(); this.fait.set(i, F); } const vus = new Map(); let nb = 0;
    for (const o of comprendre(texte)) { const n = (vus.get(o.cle) ?? 0) + 1; vus.set(o.cle, n); if (n > (F.get(o.cle) ?? 0)) { F.set(o.cle, n); nb++; this.surOrdre?.(o, texte); } } this.dernier = { p, t, F }; if (final && !F.size && !nb) this.surIncompris?.(texte.trim());
  }
  /** Ordre écrit au clavier. */
  ecrit(texte) { if (this.enChoix) { const n = choisir(texte, this.enChoix); if (n) { this.surChoix?.(n); return; } } const l = comprendre(texte); if (!l.length) this.surIncompris?.(texte); for (const o of l) this.surOrdre?.(o, texte); }
  /** Octave parle : sous-titre toujours, voix si le navigateur en a une française. prio 2 coupe la phrase en cours, prio 0 se tait si Octave parle déjà. */
  dire(texte, prio = 1) {
    const t = performance.now(), occupe = this.parle && t < this.parle.fin - 500; if (occupe && prio < 1) return false; if (occupe && prio < 2 && this.parle.prio >= prio && this.file) return false; if (occupe && prio < 2) { this.file = { texte, prio }; return true; }
    const duree = 900 + texte.length * 62; this.parle = { fin: t + duree + 500, mots: new Set(plat(texte).split(' ')), prio }; this.surDire?.(texte, duree); clearTimeout(this.tp); const suite = () => { const f = this.file; this.file = null; this.son.finDuck(); if (f) this.dire(f.texte, f.prio); }; this.tp = setTimeout(suite, duree);
    if (!this.muette && !this.son.muet && this.synth && this.voixFr) { try { this.synth.cancel(); const u = new SpeechSynthesisUtterance(texte); u.voice = this.voixFr; u.lang = this.voixFr.lang; u.rate = 1.14; u.pitch = 0.86; u.volume = 1; u.onstart = () => this.son.duck(0.42); u.onend = () => { if (this.parle?.mots && this.u === u) { this.parle.fin = performance.now() + 450; clearTimeout(this.tp); suite(); } }; this.u = u; this.synth.speak(u); } catch { /* pas de voix : le sous-titre suffit */ } } return true;
  }
  taire() { try { this.synth?.cancel(); } catch { /* rien à couper */ } this.file = null; this.son.finDuck(); }
}
