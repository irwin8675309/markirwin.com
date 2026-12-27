/** Original Web Audio motifs. Each color has a distinct playful cue. */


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

  // Must be called synchronously from inside a user gesture (tap/click) so iPad Safari
  // creates and resumes the AudioContext while the gesture is still active.
  function unlock() {
    unlockSpeech();
    const audio = ensure();
    if (!audio) return false;
    if (audio.state !== 'running') {
      try {
        const resumed = audio.resume();
        if (resumed && typeof resumed.then === 'function') {
          resumed.then(() => {
            unlocked = audio.state === 'running';
            applyGain();
          }).catch(() => {});
        }
      } catch {
        // Ignore; a later tap will try again.
      }
    }
    if (!unlocked) {
      // Playing a silent buffer inside the gesture unlocks audio on older iOS Safari.
      try {
        const buffer = audio.createBuffer(1, 1, 22050);
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        source.start(0);
      } catch {
        // Ignore.
      }
    }
    unlocked = audio.state === 'running' || unlocked;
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

  // One clearly different sound per color. The same cue plays when the center
  // display lights a color and when a child taps that color's button.
  // Each cue finishes well within the shortest light (Hard, 440 ms).
  const COLOR_CUES = {
    // Red circle: low, warm "boom-boom" drum.
    red: [
      { freq: 165, duration: 0.16, type: 'triangle', gain: 0.34, delay: 0, slideTo: 110 },
      { freq: 165, duration: 0.18, type: 'triangle', gain: 0.34, delay: 0.17, slideTo: 110 },
      { freq: 330, duration: 0.16, type: 'sine', gain: 0.12, delay: 0 },
    ],
    // Blue star: bright rising "dee-doo" whistle.
    blue: [
      { freq: 587, duration: 0.13, type: 'sine', gain: 0.28, delay: 0 },
      { freq: 880, duration: 0.22, type: 'sine', gain: 0.28, delay: 0.13, slideTo: 988 },
      { freq: 1175, duration: 0.18, type: 'triangle', gain: 0.08, delay: 0.15 },
    ],
    // Yellow heart: happy high three-note bounce "la-la-lee".
    yellow: [
      { freq: 1047, duration: 0.09, type: 'triangle', gain: 0.26, delay: 0 },
      { freq: 1319, duration: 0.09, type: 'triangle', gain: 0.26, delay: 0.1 },
      { freq: 1568, duration: 0.16, type: 'triangle', gain: 0.26, delay: 0.2 },
    ],
    // Green diamond: playful springy "boing" that wobbles down and up.
    green: [
      { freq: 523, duration: 0.12, type: 'square', gain: 0.12, delay: 0, slideTo: 392 },
      { freq: 392, duration: 0.12, type: 'square', gain: 0.12, delay: 0.12, slideTo: 494 },
      { freq: 494, duration: 0.14, type: 'triangle', gain: 0.24, delay: 0.24, slideTo: 440 },
    ],
  };

  function playColorMotif(color) {
    const cue = COLOR_CUES[color];
    if (!cue) return;
    cue.forEach((note) => tone(note));
    played.push({
      kind: 'color',
      color,
      motif: cue.map((note) => note.freq).join('-'),
      theme: getSettings().theme || 'rainbow',
      muted: !!getSettings().muted,
      volume: getSettings().volume,
    });
  }


  // ---- Spoken prompts (Web Speech API, fully offline, built into iPad Safari) ----
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  let speechUnlocked = false;
  let chosenVoice = null;
  const spoken = [];

  function pickVoice() {
    if (!synth) return null;
    let voices = [];
    try {
      voices = synth.getVoices() || [];
    } catch {
      return null;
    }
    if (!voices.length) return null;
    const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang || ''));
    if (!english.length) return null;
    const preferred = ['Samantha', 'Karen', 'Moira', 'Tessa', 'Serena', 'Google US English', 'Ava', 'Allison'];
    for (const name of preferred) {
      const hit = english.find((v) => (v.name || '').includes(name));
      if (hit) return hit;
    }
    return english.find((v) => /^en[-_]US/i.test(v.lang || '')) || english[0];
  }

  if (synth && typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', () => {
      chosenVoice = pickVoice();
    });
  }

  function speechAllowed() {
    const settings = getSettings();
    return !!synth && !settings.muted && (settings.volume ?? 0.7) > 0;
  }

  function stopSpeech() {
    if (!synth) return;
    try {
      synth.cancel();
    } catch {
      // Ignore.
    }
  }

  // iPad Safari only lets speech start after it has been used inside a user tap.
  // Speak a silent utterance during the first tap to unlock it.
  function unlockSpeech() {
    if (!synth || speechUnlocked) return;
    try {
      const warm = new SpeechSynthesisUtterance(' ');
      warm.volume = 0;
      synth.speak(warm);
      speechUnlocked = true;
      chosenVoice = pickVoice();
    } catch {
      // Ignore.
    }
  }

  function speak(text) {
    if (!text || !speechAllowed()) return false;
    stopSpeech();
    try {
      const utterance = new SpeechSynthesisUtterance(String(text));
      const settings = getSettings();
      if (!chosenVoice) chosenVoice = pickVoice();
      if (chosenVoice) utterance.voice = chosenVoice;
      utterance.lang = (chosenVoice && chosenVoice.lang) || 'en-US';
      utterance.rate = 0.95;
      utterance.pitch = 1.05;
      utterance.volume = Math.max(0, Math.min(1, settings.volume ?? 0.7));
      synth.speak(utterance);
      spoken.push(String(text));
      return true;
    } catch {
      return false;
    }
  }

  return {
    speak,
    stopSpeech,
    unlockSpeech,
    spoken,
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
      // Same sound as the center demo, so children can copy what they heard.
      playColorMotif(color);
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
