/** App bootstrap: menus, engine wiring, pause/visibility, PWA, and persistence. */

import { GAME_NAME } from './config.js';
import { createAudioEngine } from './audio.js';
import { createRealClock } from './clock.js';
import { createGameEngine } from './engine.js';
import { createInputController, lockViewportGestures } from './input.js';
import { createSettingsStore } from './settings.js';
import { createUi } from './ui.js';

const settingsStore = createSettingsStore();
const audio = createAudioEngine({ getSettings: () => settingsStore.get() });
const ui = createUi({ settingsStore, audio });
const clock = createRealClock();

let engine = null;
let currentMode = null;
let gameActive = false;
let keepCelebrationForNewColor = false;

function persist(partial) {
  const next = settingsStore.set(partial);
  ui.syncAgeToggles();
  ui.syncMuteButton();
  audio.applyGain();
  const soundOff = next.muted || (next.volume ?? 0.7) <= 0;
  if (soundOff) audio.stopSpeech();
  if (engine) engine.updateSettings(next);
  return next;
}

function feedbackFor(result) {
  if (!result) return '';
  if (result.message === 'success') return 'Yes!';
  if (result.message === 'encourage' || result.message === 'tryAgain') return 'Nice try! Watch again!';
  if (result.message === 'movingOn') return 'Great trying! Here is a new one!';
  if (result.message === 'tie') return 'Both stars!';
  if (result.message === 'player1' || result.message === 'player2') return 'Star!';
  return '';
}

// Speak an on-screen gameplay message aloud so children who can't read yet still hear it.
let lastSpokenFeedback = null;
function sayFeedback(text) {
  if (!text) {
    lastSpokenFeedback = null;
    return;
  }
  // The same message can be set twice in a row (a miss, then the round result); say it once.
  if (text === lastSpokenFeedback) return;
  lastSpokenFeedback = text;
  audio.speak(text);
}

function bindEngineEvents(instance) {
  return (event) => {
    const state = instance.getState();
    if (event.type === 'board') {
      ui.renderPads(event.colorCount);
    }
    if (event.type === 'hint') {
      ui.showHint(event.playerId, event.color);
    }
    if (event.type === 'presenting') {
      // A new sequence is about to play: drop any confetti left from the round win
      // unless this is the "A new color!" moment, which gets to finish before the first light.
      if (!keepCelebrationForNewColor) ui.clearCelebration();
      keepCelebrationForNewColor = false;
      ui.clearLights();
      ui.setFeedback('Watch');
      // "Watch" is shown, but not spoken: the color sounds start right after it.
      lastSpokenFeedback = 'Watch';
      ui.setButtonsEnabled(state.mode, state.currentPlayer, false);
      ui.renderStars(state);
    }
    if (event.type === 'visualReset') {
      ui.visualReset();
    }
    if (event.type === 'illuminate') {
      // Lights are flashing: celebration pieces must never cover them.
      ui.clearCelebration();
      // Stop any spoken prompt so it never talks over the color sounds.
      audio.stopSpeech();
      const lit = state.mode === 'against' ? [1, 2] : [state.mode === 'practice' ? 1 : state.currentPlayer];
      ui.illuminate(event.color, true, lit);
      audio.illuminate(event.color);
    }
    if (event.type === 'dim') {
      ui.illuminate(event.color, false);
    }
    if (event.type === 'inputStart') {
      const prompt = state.mode === 'together' ? 'Your turn' : 'Go!';
      ui.setFeedback(state.mode === 'together' ? '' : 'Go!');
      sayFeedback(prompt);
      ui.setButtonsEnabled(state.mode, state.currentPlayer, true);
      ui.renderStars(state);
    }
    if (event.type === 'press') {
      ui.clearHint();
      audio.press(event.color);
    }
    if (event.type === 'mistake') {
      audio.mistake();
      // On the last miss the round result says we are moving on instead.
      if (!event.movingOn) {
        ui.setFeedback('Nice try! Watch again!');
        sayFeedback('Nice try! Watch again!');
      }
    }
    if (event.type === 'playerComplete') {
      audio.correct();
    }
    if (event.type === 'roundResult') {
      ui.clearHint();
      ui.setButtonsEnabled(state.mode, state.currentPlayer, false);
      ui.renderStars(instance.getState());
      const feedback = feedbackFor(event.result);
      ui.setFeedback(feedback);
      sayFeedback(feedback);
      if (event.result.starAwardedTo) audio.star();
      if (event.result.tie || event.result.starAwardedTo === 'shared' || event.result.success || event.result.movingOn) {
        ui.burstConfetti();
      }
    }
    if (event.type === 'colorAdded') {
      ui.renderPads(event.colorCount);
      ui.celebrateNewColor(event.color);
      ui.setFeedback('A new color!');
      sayFeedback('A new color!');
      ui.burstConfetti();
      keepCelebrationForNewColor = true;
      audio.newColor();
    }
    if (event.type === 'difficultyChanged') {
      ui.renderPads(event.settings.colorCount);
      ui.setFeedback('A little trickier!');
      sayFeedback('A little trickier!');
    }
    if (event.type === 'ended') {
      gameActive = false;
      audio.complete();
      const settings = settingsStore.get();
      if (state.mode === 'together') {
        settingsStore.updateBests({ togetherLength: Math.max(settings.personalBests.togetherLength, state.longest) });
        ui.showEnd({
          title: 'You did it together!',
          copy: `You followed ${state.longest} colors and earned ${state.stars.shared} stars.`,
          theme: settings.theme,
        });
      } else if (state.mode === 'practice') {
        settingsStore.updateBests({ practiceLength: Math.max(settings.personalBests.practiceLength, state.sequence.length) });
        ui.showEnd({
          title: 'Wonderful practice!',
          copy: `You remembered a pattern of ${state.sequence.length} colors.`,
          theme: settings.theme,
        });
      } else {
        const best = Math.max(state.stars[1], state.stars[2]);
        settingsStore.updateBests({ againstStars: Math.max(settings.personalBests.againstStars, best) });
        ui.showEnd({
          title: 'Great racing, both of you!',
          copy: `Stars: ${state.stars[1]} and ${state.stars[2]}. Everyone gets a cheer!`,
          theme: settings.theme,
        });
      }
      audio.speak(document.getElementById('end-title').textContent);
    }
  };
}

function startGame(mode) {
  audio.stopSpeech();
  audio.unlock();
  currentMode = mode;
  gameActive = true;
  const settings = settingsStore.get();
  ui.closeOverlays();
  ui.clearCelebration();
  keepCelebrationForNewColor = false;
  ui.showScreen('game');
  ui.applyCurrentTheme();
  ui.renderPads(settings.colorCount);
  engine = createGameEngine({
    mode,
    settings,
    clock,
    onEvent: (event) => bindEngineEvents(engine)(event),
  });
  engine.start();
  window.__FTC__ = {
    getState: () => engine.getState(),
    handleInput: (playerId, color) => engine.handleInput(playerId, color),
    pause: () => engine.pause(),
    resume: () => engine.resume(),
    restart: () => engine.restart(),
    settings: () => settingsStore.get(),
  };
}

function leaveGame() {
  gameActive = false;
  audio.stopSpeech();
  if (engine) engine.stop();
  engine = null;
  ui.closeOverlays();
  ui.clearCelebration();
  keepCelebrationForNewColor = false;
  ui.showScreen('home');
  ui.syncAgeToggles();
}

function requestExit() {
  if (!gameActive) {
    leaveGame();
    return;
  }
  engine?.pause();
  ui.clearCelebration();
  audio.stopSpeech();
  ui.openOverlay('exit');
}

const input = createInputController({
  lockoutMs: settingsStore.get().inputLockoutMs,
  onColorPress(playerId, color) {
    if (!engine) return;
    engine.handleInput(playerId, color);
  },
});
input.bind(document.getElementById('game-board'));
lockViewportGestures();

// iPad Safari only allows audio to start inside a user gesture. Unlock on the first
// touch/click anywhere (capture phase, synchronously) so the first demo has sound.
['pointerdown', 'touchend', 'mousedown', 'keydown'].forEach((type) => {
  document.addEventListener(type, () => audio.unlock(), { capture: true, passive: true });
});

document.getElementById('home-age-balance').addEventListener('click', () => {
  audio.unlock();
  audio.ui();
  persist({ ageBalancing: !settingsStore.get().ageBalancing });
});

document.querySelectorAll('[data-start-mode]').forEach((btn) => {
  btn.addEventListener('click', () => startGame(btn.dataset.startMode));
});

document.querySelectorAll('[data-open]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    const target = btn.dataset.open;
    ui.clearCelebration();
    if (target === 'difficulty') ui.renderDifficulty();
    if (target === 'themes') ui.renderThemes();
    if (target === 'settings') {
      ui.renderSettings();
      ui.syncAgeToggles();
    }
    ui.showScreen(target);
  });
});

document.getElementById('difficulty-choices').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-difficulty]');
  if (!btn) return;
  settingsStore.applyDifficulty(btn.dataset.difficulty);
  ui.clearCelebration();
  ui.renderDifficulty();
});

document.getElementById('theme-choices').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-theme-id]');
  if (!btn) return;
  persist({ theme: btn.dataset.themeId });
  ui.clearCelebration();
  ui.applyCurrentTheme();
  ui.renderThemes();
});

document.getElementById('settings-list').addEventListener('input', (event) => {
  const t = event.target;
  if (t.id === 'settings-volume') persist({ volume: Number(t.value) / 100, muted: false });
  if (t.id === 'settings-colors') persist({ colorCount: Number(t.value), autoRampColors: false, maxColorCount: Number(t.value) });
  if (t.id === 'settings-illumination') persist({ illuminationMs: Number(t.value) });
  if (t.id === 'settings-pause') persist({ pauseMs: Number(t.value) });
  if (t.id === 'settings-length') persist({ maxSequenceLength: Number(t.value) });
  if (t.id === 'settings-rounds') persist({ rounds: Number(t.value) });
  if (t.id === 'settings-score') persist({ winningScore: Number(t.value) });
  if (t.id === 'settings-younger') persist({ youngerPlayer: Number(t.value) });
  const label = document.querySelector(`[data-value-for="${t.id}"]`);
  if (label) label.textContent = t.value;
});

document.getElementById('settings-list').addEventListener('change', (event) => {
  const t = event.target;
  if (t.id === 'settings-muted') persist({ muted: !t.checked });
  if (t.id === 'settings-age-balance') persist({ ageBalancing: t.checked });
  if (t.id === 'settings-auto') persist({ autoDifficulty: t.checked });
  if (t.id === 'settings-timer') persist({ responseTimerMs: t.checked ? 14000 : 0 });
});

document.getElementById('btn-pause').addEventListener('click', () => {
  if (!engine || !gameActive) return;
  engine.pause();
  ui.clearCelebration();
  audio.stopSpeech();
  ui.openOverlay('pause');
});

document.getElementById('btn-resume').addEventListener('click', () => {
  ui.closeOverlays();
  engine?.resume();
});

document.getElementById('btn-restart').addEventListener('click', () => {
  ui.closeOverlays();
  ui.clearCelebration();
  audio.stopSpeech();
  keepCelebrationForNewColor = false;
  engine?.restart();
  gameActive = true;
});

document.getElementById('btn-exit').addEventListener('click', requestExit);
document.getElementById('btn-stay').addEventListener('click', () => {
  ui.closeOverlays();
  engine?.resume();
});
document.getElementById('btn-confirm-exit').addEventListener('click', leaveGame);
document.getElementById('btn-play-again').addEventListener('click', () => startGame(currentMode));
document.getElementById('btn-end-home').addEventListener('click', leaveGame);

document.getElementById('btn-mute').addEventListener('click', () => {
  persist({ muted: !settingsStore.get().muted });
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && gameActive && engine) {
    engine.pause();
    ui.clearCelebration();
    audio.stopSpeech();
    ui.openOverlay('pause');
  }
});

window.addEventListener('pagehide', () => {
  if (gameActive && engine) engine.pause();
  audio.stopSpeech();
});

window.addEventListener('orientationchange', () => {
  ui.clearLights();
  ui.clearCelebration();
});
window.addEventListener('resize', () => {
  ui.clearCelebration();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

document.title = GAME_NAME;
ui.showScreen('home');
ui.syncAgeToggles();
