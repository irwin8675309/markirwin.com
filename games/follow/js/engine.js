/** Follow the Color state machine. UI-free so tests can drive every rule. */

import { COLOR_IDS, paletteFor } from './config.js';
import { nextDifficulty } from './settings.js';
import { createSequence, extendSequence, hasConsecutiveRepeat } from './sequence.js';

export const PHASES = Object.freeze({
  WAITING: 'waiting',
  PRESENTING: 'presenting',
  INPUT: 'input',
  VALIDATING: 'validating',
  EVALUATING: 'evaluating',
  FEEDBACK: 'feedback',
  ADVANCING: 'advancing',
  PAUSED: 'paused',
  ENDED: 'ended',
});

function emptyPlayer() {
  return {
    progress: 0,
    done: false,
    success: false,
    finishTime: null,
    lastInputAt: -Infinity,
  };
}

function clonePlayers() {
  return { 1: emptyPlayer(), 2: emptyPlayer() };
}

export function createGameEngine({
  mode,
  settings,
  clock,
  rng = Math.random,
  onEvent = () => {},
} = {}) {
  if (!clock) throw new Error('Engine requires a clock');

  const state = {
    mode,
    phase: PHASES.WAITING,
    pausedFrom: null,
    sequence: [],
    round: 0,
    currentPlayer: 1,
    players: clonePlayers(),
    stars: { shared: 0, 1: 0, 2: 0 },
    generation: 0,
    inputOpensAt: 0,
    successfulRounds: 0,
    lastResult: null,
    winner: null,
    settings: { ...settings },
  };

  function emit(type, payload = {}) {
    onEvent({ type, phase: state.phase, ...payload });
  }

  function snapshot() {
    return {
      mode: state.mode,
      phase: state.phase,
      pausedFrom: state.pausedFrom,
      sequence: state.sequence.slice(),
      round: state.round,
      currentPlayer: state.currentPlayer,
      players: {
        1: { ...state.players[1] },
        2: { ...state.players[2] },
      },
      stars: { ...state.stars },
      generation: state.generation,
      successfulRounds: state.successfulRounds,
      lastResult: state.lastResult ? { ...state.lastResult } : null,
      winner: state.winner,
      settings: { ...state.settings },
      acceptingInput: state.phase === PHASES.INPUT && clock.now() >= state.inputOpensAt,
    };
  }

  function palette() {
    return paletteFor(state.settings.colorCount);
  }

  function activePlayers() {
    if (state.mode === 'against') return [1, 2];
    if (state.mode === 'practice') return [1];
    return [state.currentPlayer];
  }

  function bumpGeneration() {
    state.generation += 1;
    clock.clearAll();
    return state.generation;
  }

  function later(fn, ms) {
    const gen = state.generation;
    clock.schedule(() => {
      if (gen !== state.generation) return;
      if (state.phase === PHASES.PAUSED) return;
      fn();
    }, ms);
  }

  function maybeRampColors() {
    if (!state.settings.autoRampColors) return;
    const ceiling = Math.max(state.settings.colorCount, state.settings.maxColorCount || state.settings.colorCount);
    if (state.settings.colorCount >= ceiling) return;
    const every = state.settings.colorRampEvery || 2;
    if (state.successfulRounds > 0 && state.successfulRounds % every === 0) {
      const nextCount = Math.min(ceiling, state.settings.colorCount + 1);
      if (nextCount > state.settings.colorCount) {
        const added = COLOR_IDS[nextCount - 1];
        state.settings = { ...state.settings, colorCount: nextCount };
        emit('colorAdded', { color: added, colorCount: nextCount, settings: { ...state.settings } });
      }
    }
  }

  function maybeAutoProgress() {
    maybeRampColors();
    if (!state.settings.autoDifficulty) return;
    if (state.successfulRounds > 0 && state.successfulRounds % 3 === 0) {
      const next = nextDifficulty(state.settings.difficulty);
      if (next !== state.settings.difficulty) {
        const presets = {
          easy: { colorCount: 2, maxColorCount: 4, autoRampColors: true, illuminationMs: 920, pauseMs: 480, resetMs: 280, maxSequenceLength: 5, responseTimerMs: 0 },
          medium: { colorCount: Math.max(4, state.settings.colorCount), maxColorCount: 4, autoRampColors: false, illuminationMs: 680, pauseMs: 320, resetMs: 240, maxSequenceLength: 8, responseTimerMs: 0 },
          hard: { colorCount: 4, maxColorCount: 4, autoRampColors: false, illuminationMs: 440, pauseMs: 200, resetMs: 200, maxSequenceLength: 12, responseTimerMs: 14000 },
        };
        state.settings = { ...state.settings, difficulty: next, ...presets[next] };
        emit('difficultyChanged', { difficulty: next, settings: { ...state.settings } });
      }
    }
  }

  function presentSequence() {
    state.phase = PHASES.PRESENTING;
    emit('presenting', { sequence: state.sequence.slice(), round: state.round });
    let index = 0;

    const showStep = () => {
      if (index >= state.sequence.length) {
        later(openInput, state.settings.inputDelayMs);
        return;
      }
      const color = state.sequence[index];
      const reveal = () => {
        emit('illuminate', { color, index, consecutiveRepeat: hasConsecutiveRepeat(state.sequence, index) });
        later(() => {
          emit('dim', { color, index });
          index += 1;
          later(showStep, state.settings.pauseMs);
        }, state.settings.illuminationMs);
      };

      if (hasConsecutiveRepeat(state.sequence, index)) {
        emit('visualReset', { color, index });
        later(reveal, state.settings.resetMs);
      } else {
        reveal();
      }
    };

    later(showStep, state.settings.pauseMs);
  }

  function openInput() {
    state.phase = PHASES.INPUT;
    state.players = clonePlayers();
    state.inputOpensAt = clock.now();
    emit('inputStart', {
      currentPlayer: state.currentPlayer,
      players: activePlayers(),
      sequenceLength: state.sequence.length,
    });
    if (state.settings.responseTimerMs > 0 && state.mode !== 'practice') {
      later(onResponseTimeout, state.settings.responseTimerMs);
    }
  }

  function onResponseTimeout() {
    if (state.phase !== PHASES.INPUT) return;
    for (const id of activePlayers()) {
      const player = state.players[id];
      if (!player.done) {
        player.done = true;
        player.success = false;
        emit('timeout', { playerId: id });
        emit('mistake', { playerId: id, reason: 'timeout' });
      }
    }
    finishRound();
  }

  function adjustedFinish(playerId) {
    const time = state.players[playerId].finishTime;
    if (time == null) return Infinity;
    if (
      state.mode === 'against' &&
      state.settings.ageBalancing &&
      playerId === state.settings.youngerPlayer
    ) {
      return time - state.settings.ageAdvantageMs;
    }
    return time;
  }

  function evaluateAgainst() {
    const p1 = state.players[1];
    const p2 = state.players[2];
    const result = {
      mode: 'against',
      round: state.round,
      sequence: state.sequence.slice(),
      p1Success: p1.success,
      p2Success: p2.success,
      starAwardedTo: null,
      tie: false,
      replay: false,
      message: '',
    };

    if (p1.success && p2.success) {
      const t1 = adjustedFinish(1);
      const t2 = adjustedFinish(2);
      if (Math.abs(t1 - t2) <= state.settings.tieWindowMs) {
        result.tie = true;
        result.starAwardedTo = 'both';
        state.stars[1] += 1;
        state.stars[2] += 1;
        result.message = 'tie';
      } else if (t1 < t2) {
        result.starAwardedTo = 1;
        state.stars[1] += 1;
        result.message = 'player1';
      } else {
        result.starAwardedTo = 2;
        state.stars[2] += 1;
        result.message = 'player2';
      }
    } else if (p1.success) {
      result.starAwardedTo = 1;
      state.stars[1] += 1;
      result.message = 'player1';
    } else if (p2.success) {
      result.starAwardedTo = 2;
      state.stars[2] += 1;
      result.message = 'player2';
    } else {
      result.replay = true;
      result.message = 'tryAgain';
    }

    if (p1.success || p2.success) state.successfulRounds += 1;
    return result;
  }

  function evaluateSolo() {
    const playerId = state.mode === 'practice' ? 1 : state.currentPlayer;
    const player = state.players[playerId];
    const result = {
      mode: state.mode,
      round: state.round,
      sequence: state.sequence.slice(),
      playerId,
      success: player.success,
      replay: false,
      starAwardedTo: null,
      message: '',
    };

    if (player.success) {
      state.successfulRounds += 1;
      if (state.mode === 'together') {
        state.stars.shared += 1;
        result.starAwardedTo = 'shared';
      }
      result.message = 'success';
    } else {
      const generous = state.mode === 'together' || state.mode === 'practice' || state.settings.difficulty === 'easy';
      result.replay = generous || state.settings.replayOnMistake !== false;
      result.message = 'encourage';
    }
    return result;
  }

  function shouldEnd(result) {
    if (state.mode === 'against') {
      if (state.stars[1] >= state.settings.winningScore || state.stars[2] >= state.settings.winningScore) {
        return true;
      }
    }
    if (state.round >= state.settings.rounds) return true;
    if (result.success !== false && !result.replay && state.sequence.length >= state.settings.maxSequenceLength) {
      return true;
    }
    if (state.mode !== 'against' && result.success && state.sequence.length >= state.settings.maxSequenceLength) {
      return true;
    }
    return false;
  }

  function endGame() {
    state.phase = PHASES.ENDED;
    clock.clearAll();
    if (state.mode === 'against') {
      if (state.stars[1] > state.stars[2]) state.winner = 1;
      else if (state.stars[2] > state.stars[1]) state.winner = 2;
      else state.winner = 'both';
    } else {
      state.winner = 'shared';
    }
    emit('ended', {
      winner: state.winner,
      stars: { ...state.stars },
      sequenceLength: state.sequence.length,
      round: state.round,
    });
  }

  function advanceAfterFeedback(result) {
    state.phase = PHASES.ADVANCING;
    emit('advancing', { result });

    if (shouldEnd(result) && !result.replay) {
      later(endGame, state.settings.advanceMs);
      return;
    }

    later(() => {
      if (result.replay) {
        presentSequence();
        return;
      }
      if (state.mode === 'together') {
        state.currentPlayer = state.currentPlayer === 1 ? 2 : 1;
      }
      maybeAutoProgress();
      state.round += 1;
      if (state.sequence.length === 0) {
        state.sequence = createSequence(palette(), rng);
      } else if (state.sequence.length < state.settings.maxSequenceLength) {
        state.sequence = extendSequence(state.sequence, palette(), rng);
      }
      if (state.round > state.settings.rounds) {
        endGame();
        return;
      }
      presentSequence();
    }, state.settings.advanceMs);
  }

  function finishRound() {
    if (state.phase !== PHASES.INPUT && state.phase !== PHASES.VALIDATING) return;
    state.phase = PHASES.EVALUATING;
    clock.clearAll();
    const result = state.mode === 'against' ? evaluateAgainst() : evaluateSolo();
    state.lastResult = result;
    state.phase = PHASES.FEEDBACK;
    emit('roundResult', { result, stars: { ...state.stars } });
    const wait = result.replay || result.message === 'encourage' || result.message === 'tryAgain'
      ? state.settings.mistakeFeedbackMs
      : state.settings.feedbackMs;
    later(() => advanceAfterFeedback(result), wait);
  }

  function maybeFinishRound() {
    const ids = activePlayers();
    if (ids.every((id) => state.players[id].done)) finishRound();
  }

  function start() {
    bumpGeneration();
    state.phase = PHASES.WAITING;
    state.sequence = [];
    state.round = 1;
    state.currentPlayer = 1;
    state.players = clonePlayers();
    state.stars = { shared: 0, 1: 0, 2: 0 };
    state.successfulRounds = 0;
    state.lastResult = null;
    state.winner = null;
    state.pausedFrom = null;
    state.sequence = createSequence(palette(), rng);
    emit('started', { mode: state.mode, round: state.round });
    presentSequence();
    return snapshot();
  }

  function handleInput(playerId, color, at = clock.now()) {
    if (state.phase === PHASES.PAUSED || state.phase === PHASES.ENDED || state.phase === PHASES.WAITING) {
      return { ignored: true, reason: 'inactive' };
    }
    if (state.phase === PHASES.PRESENTING || state.phase === PHASES.FEEDBACK || state.phase === PHASES.EVALUATING || state.phase === PHASES.ADVANCING) {
      return { ignored: true, reason: 'not-input' };
    }
    if (state.phase !== PHASES.INPUT && state.phase !== PHASES.VALIDATING) {
      return { ignored: true, reason: 'phase' };
    }
    if (at < state.inputOpensAt) {
      return { ignored: true, reason: 'too-early' };
    }
    if (!activePlayers().includes(playerId)) {
      return { ignored: true, reason: 'wrong-player' };
    }

    const player = state.players[playerId];
    if (player.done) return { ignored: true, reason: 'already-done' };
    if (at - player.lastInputAt < state.settings.inputLockoutMs) {
      return { ignored: true, reason: 'lockout' };
    }

    player.lastInputAt = at;
    state.phase = PHASES.VALIDATING;
    emit('press', { playerId, color });

    const expected = state.sequence[player.progress];
    if (color !== expected) {
      player.done = true;
      player.success = false;
      emit('mistake', { playerId, color, expected });
      state.phase = PHASES.INPUT;
      maybeFinishRound();
      return { ignored: false, correct: false, expected };
    }

    player.progress += 1;
    emit('progress', { playerId, progress: player.progress, length: state.sequence.length });
    if (player.progress >= state.sequence.length) {
      player.done = true;
      player.success = true;
      player.finishTime = at;
      emit('playerComplete', { playerId, finishTime: at });
    }
    state.phase = PHASES.INPUT;
    maybeFinishRound();
    return { ignored: false, correct: true, complete: player.success };
  }

  function pause() {
    if (state.phase === PHASES.PAUSED || state.phase === PHASES.ENDED || state.phase === PHASES.WAITING) {
      return snapshot();
    }
    state.pausedFrom = state.phase;
    state.phase = PHASES.PAUSED;
    clock.clearAll();
    emit('paused', { from: state.pausedFrom });
    return snapshot();
  }

  function resume() {
    if (state.phase !== PHASES.PAUSED) return snapshot();
    const from = state.pausedFrom;
    state.pausedFrom = null;
    emit('resumed', { from });
    if (from === PHASES.PRESENTING || from === PHASES.INPUT || from === PHASES.VALIDATING) {
      presentSequence();
    } else if (from === PHASES.FEEDBACK || from === PHASES.EVALUATING || from === PHASES.ADVANCING) {
      const result = state.lastResult || { replay: false, success: true };
      advanceAfterFeedback(result);
    } else {
      presentSequence();
    }
    return snapshot();
  }

  function restart() {
    emit('restarted');
    return start();
  }

  function stop() {
    bumpGeneration();
    state.phase = PHASES.WAITING;
    state.pausedFrom = null;
    emit('stopped');
    return snapshot();
  }

  function updateSettings(next) {
    state.settings = { ...state.settings, ...next };
  }

  return {
    start,
    handleInput,
    pause,
    resume,
    restart,
    stop,
    updateSettings,
    getState: snapshot,
    PHASES,
  };
}

export function compareFinishTimes(t1, t2, { tieWindowMs, ageBalancing, youngerPlayer, ageAdvantageMs }) {
  let a = t1;
  let b = t2;
  if (ageBalancing && youngerPlayer === 1) a -= ageAdvantageMs;
  if (ageBalancing && youngerPlayer === 2) b -= ageAdvantageMs;
  if (Math.abs(a - b) <= tieWindowMs) return 'tie';
  return a < b ? 1 : 2;
}
