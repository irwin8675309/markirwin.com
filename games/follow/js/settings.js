/** Settings load, validate, apply difficulty presets, and persist. */

import {
  DEFAULT_SETTINGS,
  DIFFICULTIES,
  DIFFICULTY_PRESETS,
  LIMITS,
  THEMES,
  clamp,
} from './config.js';
import { loadJson, resolveStorage, saveJson } from './storage.js';

function asNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asBool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

export function sanitizeSettings(input = {}) {
  const base = { ...DEFAULT_SETTINGS, ...input };
  const difficulty = DIFFICULTIES.includes(base.difficulty) ? base.difficulty : DEFAULT_SETTINGS.difficulty;
  const theme = THEMES.includes(base.theme) ? base.theme : DEFAULT_SETTINGS.theme;
  const youngerPlayer = base.youngerPlayer === 2 ? 2 : 1;

  return {
    version: 2,
    theme,
    difficulty,
    volume: clamp(asNumber(base.volume, DEFAULT_SETTINGS.volume), LIMITS.volume.min, LIMITS.volume.max),
    muted: asBool(base.muted, DEFAULT_SETTINGS.muted),
    colorCount: clamp(Math.round(asNumber(base.colorCount, DEFAULT_SETTINGS.colorCount)), LIMITS.colorCount.min, LIMITS.colorCount.max),
    maxColorCount: Math.max(
      clamp(Math.round(asNumber(base.colorCount, DEFAULT_SETTINGS.colorCount)), LIMITS.colorCount.min, LIMITS.colorCount.max),
      clamp(Math.round(asNumber(base.maxColorCount, DEFAULT_SETTINGS.maxColorCount)), LIMITS.colorCount.min, LIMITS.colorCount.max),
    ),
    autoRampColors: asBool(base.autoRampColors, DEFAULT_SETTINGS.autoRampColors),
    colorRampEvery: clamp(Math.round(asNumber(base.colorRampEvery, DEFAULT_SETTINGS.colorRampEvery)), 1, 6),
    illuminationMs: clamp(Math.round(asNumber(base.illuminationMs, DEFAULT_SETTINGS.illuminationMs)), LIMITS.illuminationMs.min, LIMITS.illuminationMs.max),
    pauseMs: clamp(Math.round(asNumber(base.pauseMs, DEFAULT_SETTINGS.pauseMs)), LIMITS.pauseMs.min, LIMITS.pauseMs.max),
    resetMs: clamp(Math.round(asNumber(base.resetMs, DEFAULT_SETTINGS.resetMs)), 160, 500),
    maxSequenceLength: clamp(Math.round(asNumber(base.maxSequenceLength, DEFAULT_SETTINGS.maxSequenceLength)), LIMITS.maxSequenceLength.min, LIMITS.maxSequenceLength.max),
    rounds: clamp(Math.round(asNumber(base.rounds, DEFAULT_SETTINGS.rounds)), LIMITS.rounds.min, LIMITS.rounds.max),
    winningScore: clamp(Math.round(asNumber(base.winningScore, DEFAULT_SETTINGS.winningScore)), LIMITS.winningScore.min, LIMITS.winningScore.max),
    responseTimerMs: clamp(Math.round(asNumber(base.responseTimerMs, DEFAULT_SETTINGS.responseTimerMs)), LIMITS.responseTimerMs.min, LIMITS.responseTimerMs.max),
    replayOnMistake: asBool(base.replayOnMistake, true),
    ageBalancing: asBool(base.ageBalancing, false),
    youngerPlayer,
    ageAdvantageMs: clamp(Math.round(asNumber(base.ageAdvantageMs, DEFAULT_SETTINGS.ageAdvantageMs)), 0, 1200),
    autoDifficulty: asBool(base.autoDifficulty, false),
    tieWindowMs: clamp(Math.round(asNumber(base.tieWindowMs, DEFAULT_SETTINGS.tieWindowMs)), 60, 400),
    inputDelayMs: clamp(Math.round(asNumber(base.inputDelayMs, DEFAULT_SETTINGS.inputDelayMs)), 80, 800),
    feedbackMs: clamp(Math.round(asNumber(base.feedbackMs, DEFAULT_SETTINGS.feedbackMs)), 400, 3000),
    mistakeFeedbackMs: clamp(Math.round(asNumber(base.mistakeFeedbackMs, DEFAULT_SETTINGS.mistakeFeedbackMs)), 400, 3000),
    advanceMs: clamp(Math.round(asNumber(base.advanceMs, DEFAULT_SETTINGS.advanceMs)), 200, 2000),
    inputLockoutMs: clamp(Math.round(asNumber(base.inputLockoutMs, DEFAULT_SETTINGS.inputLockoutMs)), 40, 250),
    personalBests: {
      togetherLength: Math.max(0, Math.round(asNumber(base.personalBests?.togetherLength, 0))),
      againstStars: Math.max(0, Math.round(asNumber(base.personalBests?.againstStars, 0))),
      practiceLength: Math.max(0, Math.round(asNumber(base.personalBests?.practiceLength, 0))),
    },
  };
}

export function applyDifficultyPreset(settings, difficulty) {
  const preset = DIFFICULTY_PRESETS[difficulty] || DIFFICULTY_PRESETS.easy;
  return sanitizeSettings({
    ...settings,
    difficulty,
    colorCount: preset.colorCount,
    maxColorCount: preset.maxColorCount,
    autoRampColors: preset.autoRampColors,
    colorRampEvery: preset.colorRampEvery,
    illuminationMs: preset.illuminationMs,
    pauseMs: preset.pauseMs,
    resetMs: preset.resetMs,
    maxSequenceLength: preset.maxSequenceLength,
    rounds: preset.rounds,
    winningScore: preset.winningScore,
    responseTimerMs: preset.responseTimerMs,
    replayOnMistake: preset.replayOnMistake,
  });
}

export function nextDifficulty(current) {
  if (current === 'easy') return 'medium';
  if (current === 'medium') return 'hard';
  return 'hard';
}

export function createSettingsStore(storage) {
  const backend = resolveStorage(storage);
  const stored = loadJson(backend);
  // Saved games from before per-child turns used 6 Easy rounds; 8 gives each child four turns.
  if (stored && !stored.version && stored.difficulty === 'easy' && stored.rounds === 6) stored.rounds = 8;
  let current = sanitizeSettings(stored || DEFAULT_SETTINGS);

  return {
    get() {
      return { ...current, personalBests: { ...current.personalBests } };
    },
    set(partial) {
      current = sanitizeSettings({ ...current, ...partial, personalBests: { ...current.personalBests, ...(partial.personalBests || {}) } });
      saveJson(backend, current);
      return this.get();
    },
    applyDifficulty(difficulty) {
      current = applyDifficultyPreset(current, difficulty);
      saveJson(backend, current);
      return this.get();
    },
    updateBests(partial) {
      current = sanitizeSettings({
        ...current,
        personalBests: { ...current.personalBests, ...partial },
      });
      saveJson(backend, current);
      return this.get();
    },
    reload() {
      current = sanitizeSettings(loadJson(backend) || DEFAULT_SETTINGS);
      return this.get();
    },
    reset() {
      current = sanitizeSettings(DEFAULT_SETTINGS);
      saveJson(backend, current);
      return this.get();
    },
  };
}
