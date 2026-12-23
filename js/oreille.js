// L'oreille : prend le micro choisi, en retire la musique du jeu, mesure le niveau et repère ce qui cloche.
// Sur téléphone et dans Safari, le micro ne se partage pas : la reconnaissance le prend seule et le niveau n'est pas mesuré.
export class Oreille {
  constructor(voix, son, memo) {
    const ua = navigator.userAgent, mobile = navigator.userAgentData?.mobile ?? /Android|iPhone|iPad|Mobile/i.test(ua), safari = /safari/i.test(ua) && !/chrome|chromium|android|edg/i.test(ua);
    this.voix = voix; this.son = son; this.memo = memo; this.mesurable = !!navigator.mediaDevices?.getUserMedia && !mobile && !safari; this.niveau = 0; this.fond = 0.004; this.parole = 0; /* secondes de voix depuis l'ouverture */ this.dit = 0; this.voise = 0; this.patience = 8; this.sansPiste = false;
    voix.oreille = this;
  }
  get ouverte() { return !!this.flux; }
  get piste() { const p = this.flux?.getAudioTracks()[0]; return p && p.readyState === 'live' && !this.sansPiste ? p : null; }
  get nom() { return this.flux?.getAudioTracks()[0]?.label || 'ce micro'; }
  /** Rend '' si tout va bien, sinon le nom de l'état à afficher. */
  async ouvrir(id = this.memo.micro_id) {
    if (!this.mesurable) return ''; this.fermer(); const a = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, n = this.tour = (this.tour ?? 0) + 1; let f;
    try { f = await navigator.mediaDevices.getUserMedia({ audio: id ? { ...a, deviceId: { exact: id } } : a }); }
    catch (e) { if (id && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) { this.memo.micro_id = undefined; return this.ouvrir(null); } return e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'refuse' : e.name === 'NotFoundError' ? 'sansmicro' : e.name === 'NotReadableError' ? 'occupe' : ''; }
    if (n !== this.tour) { f.getTracks().forEach((t) => t.stop()); return ''; } this.flux = f; this.parole = this.dit = this.vain = this.voise = 0;
    try { this.c ??= new (window.AudioContext ?? window.webkitAudioContext)(); this.c.resume?.().catch?.(() => {}); this.s = this.c.createMediaStreamSource(f); this.an = this.c.createAnalyser(); this.an.fftSize = 1024; this.s.connect(this.an); this.b = new Float32Array(1024); } catch { this.an = null; } return '';
  }
  fermer() { this.tour = (this.tour ?? 0) + 1; this.s?.disconnect(); this.flux?.getTracks().forEach((t) => t.stop()); this.flux = this.s = this.an = null; this.niveau = 0; }
  async liste() { try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications'); } catch { return []; } }
  /** Un texte est arrivé : la reconnaissance marche. */
  texte() { this.dit = this.vain = 0; this.repond = true; }
  /** À chaque image. La musique baisse dès qu'une voix se détache du fond, avant même que les mots soient reconnus. */
  update() {
    if (!this.an) return; const m = performance.now(), dt = Math.min(0.5, (m - (this.vu ?? m)) / 1000); this.vu = m; this.an.getFloatTimeDomainData(this.b); let s = 0; for (let i = 0; i < 1024; i++) s += this.b[i] * this.b[i]; const n = Math.sqrt(s / 1024); this.niveau += (n - this.niveau) * (1 - Math.exp(-dt * (n > this.niveau ? 30 : 9))); 
    this.fond += (n - this.fond) * (1 - Math.exp(-dt / (n < this.fond ? 0.3 : 6))); const parle = this.niveau > Math.max(0.012, this.fond * 2.4); this.voise = parle ? this.voise + dt : 0; if (this.voise > 0.12) { this.dit += dt; this.parole += dt; this.vain = (this.vain ?? 0) + dt; if (this.vain < 6 && (this.tDuck = (this.tDuck ?? 0) - dt) <= 0) { this.tDuck = 0.25; this.son.duck(0.25, 0.9); } }
    // une voix nette et aucun mot en retour : on essaie d'abord sans la piste choisie, puis on le dit
    if (this.dit > this.patience && this.voix.active && !this.repond) { this.dit = 0; if (this.piste) { this.sansPiste = true; this.voix.relancer(); } else this.voix._etat('muet'); }
  }
  /** Le niveau de 0 à 1, pour l'affichage. */
  get jauge() { return Math.min(1, Math.max(0, (Math.log10(this.niveau + 1e-5) + 2.7) / 2)); }
  bilan() { const v = this.voix; return `Voix : ${v.dispo ? v.etat : 'non reconnue par ce navigateur'}${v.erreur ? ' (' + v.erreur + ')' : ''}${this.flux ? `, micro « ${this.nom} »${this.sansPiste ? ', écoute par défaut' : ''}` : ''}.`; }
}
