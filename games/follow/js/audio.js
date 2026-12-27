/** Original Web Audio motifs. Each color has a distinct playful cue. */

import { COLOR_META, COLOR_MOTIFS } from './config.js';

export function createAudioEngine({
  getSettings = () => ({ volume: 0.7, muted: false, theme: 'rainbow' }),
  AudioContextImpl = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null),
} = {}) {
  let ctx = null;
  let master = null;
  let unlocked = false;
  const played = [];

  function ensure() {
    if (!AudioContextImpl) return null;
    if (!ctx) {
      ctx = new AudioContextImpl();
      master = ctx.createGain();
      master.connect(ctx.destination);
    }
    return ctx;
  }

  function applyGain() {
    if (!master) return;
    const settings = getSettings();
    const volume = settings.muted ? 0 : Math.max(0, Math.min(1, settings.volume ?? 0.7));
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.02);
  }

  async function unlock() {
    const audio = ensure();
    if (!audio) return false;
    if (audio.state === 'suspended') {
      try {
        await audio.resume();
      } catch {
        return false;
      }
    }
    unlocked = audio.state === 'running';
    applyGain();
    return unlocked;
  }

  function tone({ freq, duration = 0.16, type = 'sine', gain = 0.18, slideTo = null, delay = 0 }) {
    const settings = getSettings();
    played.push({
      freq,
      duration,
      type,
      muted: !!settings.muted,
      volume: settings.volume,
      theme: settings.theme || 'rainbow',
    });
    if (settings.muted || (settings.volume ?? 0) <= 0) return;
    const audio = ensure();
    if (!audio || !master) return;
    applyGain();
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function chord(freqs, duration = 0.28) {
    freqs.forEach((freq, i) => tone({ freq, duration, delay: i * 0.05, gain: 0.12, type: 'triangle' }));
  }

  function playColorMotif(color, { short = false } = {}) {
    const motif = COLOR_MOTIFS[color];
    const meta = COLOR_META[color];
    if (!motif || !meta) return;
    const theme = getSettings().theme || 'rainbow';
    const space = theme === 'space';
    const type = space ? 'square' : theme === 'pony' ? 'triangle' : 'sine';
    const notes = short ? motif.notes.slice(0, 1) : motif.notes;
    notes.forEach((freq, index) => {
      tone({
        freq,
        duration: short ? 0.12 : space ? 0.11 : 0.14,
        type,
        gain: space ? 0.08 : 0.13,
        delay: index * (short ? 0 : 0.07),
        slideTo: space ? motif.spaceSlide : null,
      });
    });
    if (!short && !space) {
      motif.sparkle.forEach((freq, index) => {
        tone({
          freq,
          duration: 0.1,
          type: 'triangle',
          gain: 0.06,
          delay: 0.05 + index * 0.04,
        });
      });
    }
    played.push({
      kind: 'color',
      color,
      motif: notes.join('-'),
      theme,
      muted: !!getSettings().muted,
      volume: getSettings().volume,
    });
  }

  return {
    unlock,
    applyGain,
    played,
    isUnlocked() {
      return unlocked;
    },
    illuminate(color) {
      playColorMotif(color);
    },
    press(color) {
      playColorMotif(color, { short: true });
    },
    correct() {
      chord([392, 494, 587], 0.22);
    },
    mistake() {
      tone({ freq: 262, duration: 0.2, type: 'sine', gain: 0.08, slideTo: 220 });
    },
    star() {
      tone({ freq: 784, duration: 0.12, type: 'triangle', gain: 0.12 });
      tone({ freq: 988, duration: 0.18, type: 'triangle', gain: 0.1, delay: 0.08 });
    },
    newColor() {
      chord([523, 659, 784, 988], 0.2);
    },
    complete() {
      chord([330, 415, 523, 659], 0.34);
    },
    ui() {
      tone({ freq: 520, duration: 0.08, type: 'sine', gain: 0.08 });
    },
    setMuted() {
      applyGain();
    },
  };
}
