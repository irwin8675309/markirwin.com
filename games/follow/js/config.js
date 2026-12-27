/** Central game configuration. All timing values live here. */

export const GAME_NAME = 'Follow the Color';
export const STORAGE_KEY = 'follow-the-color-v1';
export const CACHE_NAME = 'follow-the-color-v1';

export const COLOR_IDS = ['red', 'blue', 'yellow', 'green'];

export const COLOR_META = {
  red: { id: 'red', label: 'Red', symbol: 'circle', toneHz: 262 },
  blue: { id: 'blue', label: 'Blue', symbol: 'star', toneHz: 392 },
  yellow: { id: 'yellow', label: 'Yellow', symbol: 'heart', toneHz: 659 },
  green: { id: 'green', label: 'Green', symbol: 'diamond', toneHz: 440 },
};

export const COLOR_MOTIFS = {
  red: { notes: [262, 330], sparkle: [523], spaceSlide: 247 },
  blue: { notes: [392, 494], sparkle: [784], spaceSlide: 370 },
  yellow: { notes: [659, 784, 988], sparkle: [1318], spaceSlide: 622 },
  green: { notes: [440, 349, 523], sparkle: [880], spaceSlide: 415 },
};

export const THEMES = ['rainbow', 'pony', 'space'];
export const MODES = ['together', 'against', 'practice'];
export const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const DIFFICULTY_PRESETS = {
  easy: {
    colorCount: 2,
    maxColorCount: 4,
    autoRampColors: true,
    colorRampEvery: 2,
    illuminationMs: 920,
    pauseMs: 480,
    resetMs: 280,
    maxSequenceLength: 5,
    rounds: 8,
    winningScore: 4,
    responseTimerMs: 0,
    replayOnMistake: true,
  },
  medium: {
    colorCount: 4,
    maxColorCount: 4,
    autoRampColors: false,
    colorRampEvery: 2,
    illuminationMs: 680,
    pauseMs: 320,
    resetMs: 240,
    maxSequenceLength: 8,
    rounds: 8,
    winningScore: 5,
    responseTimerMs: 0,
    replayOnMistake: true,
  },
  hard: {
    colorCount: 4,
    maxColorCount: 4,
    autoRampColors: false,
    colorRampEvery: 2,
    illuminationMs: 440,
    pauseMs: 200,
    resetMs: 200,
    maxSequenceLength: 12,
    rounds: 10,
    winningScore: 6,
    responseTimerMs: 14000,
    replayOnMistake: true,
  },
};

export const TIMING = {
  inputDelayMs: 280,
  feedbackMs: 1400,
  mistakeFeedbackMs: 1600,
  advanceMs: 700,
  inputLockoutMs: 90,
  tieWindowMs: 180,
  ageAdvantageMs: 450,
  visualResetMinMs: 180,
  startCountdownMs: 600,
  celebrationMs: 2800,
  autoProgressRounds: 3,
};

/** Play Together on Easy: each child grows her own pattern. */
export const CHILD_LEVELS = {
  younger: { startLength: 1, maxLength: 3, maxColors: 2 },
  older: { startLength: 2, maxLength: 5, maxColors: 4 },
};

export const HELP = {
  hintAfterMisses: 2,
  moveOnAfterMisses: 3,
};

export const LIMITS = {
  colorCount: { min: 2, max: 4 },
  illuminationMs: { min: 280, max: 1600 },
  pauseMs: { min: 120, max: 900 },
  maxSequenceLength: { min: 3, max: 16 },
  rounds: { min: 3, max: 16 },
  winningScore: { min: 2, max: 12 },
  volume: { min: 0, max: 1 },
  responseTimerMs: { min: 0, max: 30000 },
};

export const DEFAULT_SETTINGS = {
  theme: 'rainbow',
  difficulty: 'easy',
  volume: 0.72,
  muted: false,
  colorCount: DIFFICULTY_PRESETS.easy.colorCount,
  maxColorCount: DIFFICULTY_PRESETS.easy.maxColorCount,
  autoRampColors: DIFFICULTY_PRESETS.easy.autoRampColors,
  colorRampEvery: DIFFICULTY_PRESETS.easy.colorRampEvery,
  illuminationMs: DIFFICULTY_PRESETS.easy.illuminationMs,
  pauseMs: DIFFICULTY_PRESETS.easy.pauseMs,
  resetMs: DIFFICULTY_PRESETS.easy.resetMs,
  maxSequenceLength: DIFFICULTY_PRESETS.easy.maxSequenceLength,
  rounds: DIFFICULTY_PRESETS.easy.rounds,
  winningScore: DIFFICULTY_PRESETS.easy.winningScore,
  responseTimerMs: DIFFICULTY_PRESETS.easy.responseTimerMs,
  replayOnMistake: true,
  ageBalancing: false,
  youngerPlayer: 1,
  ageAdvantageMs: TIMING.ageAdvantageMs,
  autoDifficulty: false,
  tieWindowMs: TIMING.tieWindowMs,
  inputDelayMs: TIMING.inputDelayMs,
  feedbackMs: TIMING.feedbackMs,
  mistakeFeedbackMs: TIMING.mistakeFeedbackMs,
  advanceMs: TIMING.advanceMs,
  inputLockoutMs: TIMING.inputLockoutMs,
  personalBests: {
    togetherLength: 0,
    againstStars: 0,
    practiceLength: 0,
  },
};

export function paletteFor(colorCount) {
  const count = Math.min(LIMITS.colorCount.max, Math.max(LIMITS.colorCount.min, colorCount | 0));
  return COLOR_IDS.slice(0, count);
}

export function nextRampColor(colorCount) {
  return COLOR_IDS[colorCount] || null;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
