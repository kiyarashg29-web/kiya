/** Tiny WebAudio synth: UI clicks, build chimes, battle hits & optional ambient drone.
 *  Everything is created lazily after a user gesture (browser autoplay policy). No audio assets needed. */
let ctx: AudioContext | null = null;
let droneOsc: OscillatorNode[] = [];
let droneGain: GainNode | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

let sfxEnabled = true;
let sfxVolume = 0.7;
let musicVolume = 0.4;
export function setSfxEnabled(on: boolean) { sfxEnabled = on; }
export function setSfxVolume(v: number) { sfxVolume = Math.max(0, Math.min(1, v)); }
export function setMusicVolume(v: number) {
  musicVolume = Math.max(0, Math.min(1, v));
  if (droneGain) droneGain.gain.value = 0.045 * musicVolume;
}

function tone(freq: number, dur = 0.09, type: OscillatorType = 'sine', vol = 0.05, when = 0, slideTo?: number) {
  if (!sfxEnabled) return;
  const a = ac(); if (!a) return;
  const o = a.createOscillator(); const g = a.createGain();
  const t = a.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol * sfxVolume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  click() { tone(880, 0.05, 'sine', 0.03); },
  build() { tone(330, 0.12, 'triangle', 0.06); tone(523, 0.14, 'triangle', 0.05, 0.09); },
  complete() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.06, i * 0.09)); },
  error() { tone(160, 0.16, 'square', 0.04, 0, 120); },
  coin() { tone(1320, 0.07, 'sine', 0.04); tone(1760, 0.1, 'sine', 0.035, 0.06); },
  hit() { tone(180, 0.08, 'sawtooth', 0.045, 0, 90); },
  skill() { tone(440, 0.2, 'sine', 0.05, 0, 990); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.06, i * 0.11)); },
  portal() { tone(220, 0.5, 'sine', 0.06, 0, 660); tone(110, 0.6, 'sine', 0.04, 0.05, 330); },
  summon() { [659, 880, 1108, 1318].forEach((f, i) => tone(f, 0.18, 'sine', 0.05, i * 0.08)); },
  ultimate() { tone(110, 0.5, 'sawtooth', 0.07, 0, 880); tone(440, 0.45, 'triangle', 0.06, 0.08, 1760); [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, 0.16 + i * 0.07)); },
};

export function setAmbientMusic(on: boolean) {
  const a = ac(); if (!a) return;
  if (!on) {
    droneOsc.forEach((o) => { try { o.stop(); } catch { /* noop */ } });
    droneOsc = [];
    droneGain?.disconnect(); droneGain = null;
    return;
  }
  if (droneOsc.length) return;
  droneGain = a.createGain(); droneGain.gain.value = 0.045 * musicVolume; droneGain.connect(a.destination);
  [110, 164.8, 220].forEach((f) => {
    const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    o.connect(droneGain!); o.start(); droneOsc.push(o);
  });
}
