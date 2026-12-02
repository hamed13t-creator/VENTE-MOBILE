'use strict';
// Fun sounds, synthesized with the Web Audio API (no audio files needed, works offline).
const SFX = { on: true, ctx: null };

function _ac() {
  if (!SFX.on) return null;
  try {
    if (!SFX.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      SFX.ctx = new C();
    }
    if (SFX.ctx.state === 'suspended') SFX.ctx.resume();
    return SFX.ctx;
  } catch (e) { return null; }
}

function _tone(f, at, d, type, vol, to) {
  const c = _ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + d + 0.03);
  } catch (e) { /* ignore audio errors */ }
}

const sfx = {
  tick() { _tone(720, 0, 0.04, 'triangle', 0.04); },
  pop() { _tone(420, 0, 0.1, 'sine', 0.18, 880); },
  coin() { _tone(988, 0, 0.07, 'square', 0.06); _tone(1319, 0.07, 0.22, 'square', 0.06); },
  // cash register "cha-ching" when a purchase is completed
  cha() {
    _tone(180, 0, 0.07, 'sawtooth', 0.07, 90);
    _tone(1568, 0.09, 0.55, 'sine', 0.16);
    _tone(2093, 0.09, 0.55, 'sine', 0.08);
    for (let i = 0; i < 5; i++) _tone(1100 + i * 140, 0.35 + i * 0.07, 0.12, 'triangle', 0.07);
  },
  up() { [523, 659, 784, 1047].forEach((f, i) => _tone(f, i * 0.11, 0.22, 'square', 0.07)); _tone(1319, 0.5, 0.5, 'triangle', 0.08); },
  bell() { _tone(659, 0, 0.4, 'sine', 0.2); _tone(523, 0.4, 0.6, 'sine', 0.2); },
  star() { [1047, 1319, 1568].forEach((f, i) => _tone(f, i * 0.09, 0.16, 'triangle', 0.1)); },
  err() { _tone(200, 0, 0.22, 'sawtooth', 0.08, 100); },
  // v14 pet voices: a cat's "mi-a-ow" and a dog's "woof" are shaped with filters (like a mouth), the parrot really talks
  pet(id) {
    const k = String(id || '').replace('pet_', '');
    if (k === 'cat') _meow();
    else if (k === 'dog') { _woof(0); _woof(0.24); }
    else if (k === 'parrot') sfx.say(t('pHello'));
    else if (k === 'bunny') { _tone(1400, 0, 0.06, 'sine', 0.08, 1900); _tone(1500, 0.09, 0.06, 'sine', 0.08, 2000); }
    else if (k === 'fish') sfx.bubble();
    else { _tone(240, 0, 0.18, 'sine', 0.14, 180); _tone(300, 0.2, 0.15, 'sine', 0.1, 220); }
  },
  bubble() { [0, 0.09, 0.2].forEach((at, i) => _tone(500 + i * 180, at, 0.08, 'sine', 0.09, 1200 + i * 200)); },
  beep() { _tone(1850, 0, 0.09, 'square', 0.035); },
  door() { _tone(1568, 0, 0.5, 'sine', 0.07); _tone(2093, 0.12, 0.6, 'sine', 0.05); },
  // the parrot speaks with the phone's own voice (works offline on most phones), high and fast like a bird
  say(text) {
    if (!SFX.on || !text || !window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') { if (SFX.on) _tone(1900, 0, 0.08, 'triangle', 0.07, 2400); return; }
    try {
      const u = new SpeechSynthesisUtterance(text), ar = /[؀-ۿ]/.test(text);
      u.lang = ar ? 'ar-SA' : 'en-US'; u.pitch = 2; u.rate = 1.15; u.volume = 0.9;
      const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(ar ? 'ar' : 'en'));
      if (v) u.voice = v;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { /* ignore speech errors */ }
  },
  whoosh() { _tone(300, 0, 0.25, 'sine', 0.1, 1200); }
};

/* a voice: a buzzy source through a band-pass "mouth" whose opening moves, so it sounds like a word, not a beep */
function _voice(at, d, f0, f1, f2, m0, m1, m2, vol, type) {
  const c = _ac(); if (!c) return;
  try {
    const t0 = c.currentTime + at, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
    o.type = type || 'sawtooth';
    o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f1, t0 + d * 0.45); o.frequency.linearRampToValueAtTime(f2, t0 + d);
    bp.type = 'bandpass'; bp.Q.value = 4;
    bp.frequency.setValueAtTime(m0, t0); bp.frequency.linearRampToValueAtTime(m1, t0 + d * 0.45); bp.frequency.linearRampToValueAtTime(m2, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04);
    g.gain.setValueAtTime(vol, t0 + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(bp); bp.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + d + 0.05);
  } catch (e) { /* ignore audio errors */ }
}
function _meow() { _voice(0, 0.62, 560, 820, 470, 900, 2200, 700, 0.5); _voice(0, 0.62, 1120, 1640, 940, 1800, 3200, 1400, 0.12); }
function _woof(at) {
  _voice(at, 0.17, 230, 170, 110, 500, 900, 350, 0.75);
  const c = _ac(); if (!c) return;
  try {                                     // a short breathy burst at the start of the bark
    const t0 = c.currentTime + at, n = c.sampleRate * 0.08 | 0, buf = c.createBuffer(1, n, c.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = 1200; g.gain.value = 0.25;
    src.connect(lp); lp.connect(g); g.connect(c.destination); src.start(t0);
  } catch (e) { /* ignore audio errors */ }
}
