// Clavier, souris, manette et écran tactile, ramenés à un seul objet. Les codes sont physiques : ZQSD sur un clavier français, WASD ailleurs.
const BLOQUE = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyF', 'KeyV']);
export class Entrees {
  constructor(cible) {
    this.cible = cible; this.touches = new Set(); this.appuis = new Set(); this.s = { g: false, d: false, dx: 0, dy: 0, m: false }; this.avant = []; this.actif = false; this.saisie = false; this.tactile = false; this.t = { x: 0, y: 0, dx: 0, dy: 0 }; this.boutons = new Set(); this.source = 'clavier';
    addEventListener('keydown', (e) => { if (this.saisie) return; this.touches.add(e.code); if (!e.repeat) this.appuis.add(e.code); if (this.actif && BLOQUE.has(e.code)) e.preventDefault(); this.source = 'clavier'; });
    addEventListener('keyup', (e) => this.touches.delete(e.code)); addEventListener('blur', () => this.vide());
    cible.addEventListener('mousedown', (e) => { if (!this.actif) return; if (!this.capture && !this.tactile) this.demander(); if (e.button === 0) this.s.g = true; if (e.button === 2) this.s.d = true; if (e.button === 1) { this.s.m = true; e.preventDefault(); } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.s.g = false; if (e.button === 2) this.s.d = false; });
    addEventListener('mousemove', (e) => { if (this.actif && (this.capture || this.libre && e.buttons)) { this.s.dx += e.movementX; this.s.dy += e.movementY; } });
    addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('pointerlockchange', () => { if (this.capture && !this.actif) document.exitPointerLock(); /* accordée trop tard : un menu est déjà ouvert */ else if (!this.capture && this.actif) this.surPerte?.(); }); document.addEventListener('pointerlockerror', () => { this.libre = true; });
  }
  get capture() { return document.pointerLockElement === this.cible; }
  demander() { try { this.cible.requestPointerLock?.()?.catch?.(() => { this.libre = true; }); } catch { this.libre = true; } }
  vide() { this.touches.clear(); this.appuis.clear(); this.boutons.clear(); this.s.g = this.s.d = false; this.t.x = this.t.y = 0; }
  /** Manette virtuelle : pouce gauche pour voler, glisser à droite pour regarder, boutons pour les armes. */
  brancherTactile(racine) {
    const manche = racine.querySelector('#manche'), bille = manche.firstElementChild; let im = null, ir = null, lx = 0, ly = 0, cx = 0, cy = 0;
    racine.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return; this.source = 'tactile'; const b = e.target.closest('[data-b]'); if (b) { e.preventDefault(); this.boutons.add(b.dataset.b); this.appuis.add('b:' + b.dataset.b); b.classList.add('on'); b.setPointerCapture(e.pointerId); const f = () => { this.boutons.delete(b.dataset.b); b.classList.remove('on'); }; b.addEventListener('pointerup', f, { once: true }); b.addEventListener('pointercancel', f, { once: true }); return; }
      if (e.clientX < innerWidth * 0.42 && im === null) { im = e.pointerId; cx = e.clientX; cy = e.clientY; manche.style.left = cx + 'px'; manche.style.top = cy + 'px'; manche.classList.add('on'); } else if (ir === null) { ir = e.pointerId; lx = e.clientX; ly = e.clientY; }
    });
    addEventListener('pointermove', (e) => { if (e.pointerId === im) { let x = (e.clientX - cx) / 52, y = (e.clientY - cy) / 52; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } this.t.x = x; this.t.y = y; bille.style.transform = `translate(${x * 34}px,${y * 34}px)`; } else if (e.pointerId === ir) { this.t.dx += (e.clientX - lx) * 2.4; this.t.dy += (e.clientY - ly) * 2.4; lx = e.clientX; ly = e.clientY; } });
    const fin = (e) => { if (e.pointerId === im) { im = null; this.t.x = this.t.y = 0; bille.style.transform = ''; manche.classList.remove('on'); } if (e.pointerId === ir) ir = null; }; addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  }
  lire() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p && p.connected && p.axes.length >= 4), z = (v) => (Math.abs(v) > 0.16 ? v : 0), k = (...c) => c.some((x) => this.touches.has(x)), a = (...c) => c.some((x) => this.appuis.has(x)), B = (n) => !!pad?.buttons[n]?.pressed, N = (n) => B(n) && !this.avant[n], T = (n) => this.boutons.has(n), TA = (n) => this.appuis.has('b:' + n);
    if (pad && (pad.axes.some((v) => Math.abs(v) > 0.4) || pad.buttons.some((b) => b.pressed))) this.source = 'manette';
    const r = {
      av: (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0) - (pad ? z(pad.axes[1]) : 0) - this.t.y, dr: (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0) + (pad ? z(pad.axes[0]) : 0) + this.t.x,
      sdx: this.s.dx + this.t.dx, sdy: this.s.dy + this.t.dy, cx: pad ? z(pad.axes[2]) : 0, cy: pad ? z(pad.axes[3]) : 0,
      haut: k('Space') || B(0) || T('haut'), bas: k('KeyC', 'ControlLeft') || B(1) || T('bas'), decolle: a('Space') || N(0) || TA('haut'), rapide: k('ShiftLeft', 'ShiftRight') || B(4) || T('rapide'),
      tir: this.s.g || B(7) || T('tir'), missile: this.s.d || B(6) || T('missile'), verrou: a('Tab') || this.s.m || N(11), larsen: a('KeyE') || N(3) || TA('larsen'), bouclier: k('KeyR') || B(5) || T('bouclier'), esquive: a('KeyQ') || N(2) || TA('esquive'), repare: a('KeyF') || N(13) || TA('repare'),
      micro: a('KeyV') || N(12) || TA('micro'), ecrire: a('KeyT'), musique: a('KeyM') || N(15), muet: a('KeyN'), pause: a('Escape', 'KeyP') || N(9), choix: [1, 2, 3].find((n) => a('Digit' + n, 'Numpad' + n) || TA('c' + n)) ?? 0,
    };
    this.avant = pad ? pad.buttons.map((b) => b.pressed) : []; this.appuis.clear(); this.s.dx = this.s.dy = 0; this.s.m = false; this.t.dx = this.t.dy = 0; return r;
  }
}
