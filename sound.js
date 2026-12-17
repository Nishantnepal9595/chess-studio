/* Sound effects, synthesised live with the Web Audio API (no audio files, works offline) */
const Sound = {
  ctx: null, master: null,
  cfg(){ const s = (window.Store && Store.p && Store.p.settings) || {}; return {on: s.soundOn !== false, vol: s.volume ?? .7}; },
  init(){
    if (this.ctx) return this.ctx;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); } catch (e) { return null; }
    return this.ctx;
  },
  unlock(){ const c = this.init(); if (c && c.state === 'suspended') c.resume().catch(() => {}); },
  ready(){
    const {on, vol} = this.cfg(); if (!on || vol <= 0) return null;
    const c = this.init(); if (!c) return null; if (c.state === 'suspended') c.resume().catch(() => {});
    this.master.gain.value = vol; return c;
  },
  // a short filtered noise burst: the "wood" of a piece landing
  knock(t, {freq = 1700, q = 1.2, dur = .05, gain = .9} = {}){
    const c = this.ctx, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const s = c.createBufferSource(); s.buffer = buf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = gain; s.connect(f).connect(g).connect(this.master); s.start(t);
  },
  tone(t, freq, {dur = .15, type = 'sine', gain = .25, to = null, attack = .005} = {}){
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + .02);
  },
  thump(t, gain = .5, freq = 150){ this.tone(t, freq, {dur: .08, gain, to: freq * .55}); },
  play(name){
    const c = this.ready(); if (!c) return; const t = c.currentTime + .01;
    switch (name) {
      case 'move': this.knock(t); this.thump(t, .35); break;
      case 'capture': this.knock(t, {freq: 1200, dur: .07, gain: 1}); this.thump(t, .6, 120); this.knock(t + .045, {freq: 2200, dur: .04, gain: .5}); break;
      case 'castle': this.knock(t); this.thump(t, .3); this.knock(t + .11, {freq: 1500}); this.thump(t + .11, .3, 135); break;
      case 'check': this.knock(t); this.tone(t + .02, 880, {dur: .12, type: 'triangle', gain: .22}); this.tone(t + .12, 660, {dur: .18, type: 'triangle', gain: .2}); break;
      case 'promote': this.knock(t); [523, 659, 784, 1047].forEach((f, i) => this.tone(t + .04 + i * .06, f, {dur: .16, type: 'triangle', gain: .16})); break;
      case 'start': [392, 523, 659].forEach((f, i) => this.tone(t + i * .09, f, {dur: .35, type: 'sine', gain: .18})); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * .1, f, {dur: .45, type: 'triangle', gain: .17})); break;
      case 'draw': [523, 523].forEach((f, i) => this.tone(t + i * .16, f, {dur: .3, type: 'sine', gain: .18})); break;
      case 'lose': [440, 392, 330, 262].forEach((f, i) => this.tone(t + i * .13, f, {dur: .4, type: 'sine', gain: .18})); break;
      case 'lowtime': this.tone(t, 1320, {dur: .07, type: 'square', gain: .06}); break;
      case 'right': this.tone(t, 880, {dur: .12, type: 'triangle', gain: .18}); this.tone(t + .09, 1320, {dur: .25, type: 'triangle', gain: .18}); break;
      case 'wrong': this.tone(t, 196, {dur: .28, type: 'sawtooth', gain: .08, to: 150}); break;
      case 'click': this.knock(t, {freq: 2500, dur: .025, gain: .4}); break;
    }
  },
  // pick the sound for a chess.js move, played on the position after it
  forMove(m, chessAfter){
    if (!m) return;
    if (chessAfter && chessAfter.inCheck && chessAfter.inCheck()) return this.play('check');
    if (m.promotion) return this.play('promote');
    const f = m.flags || ''; if (f.includes('k') || f.includes('q')) return this.play('castle');
    if (m.captured) return this.play('capture');
    this.play('move');
  }
};
['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => Sound.unlock(), {capture: true, passive: true}));
