/** Screens, game board rendering, celebrations, and settings controls. */

import { COLOR_META, paletteFor } from './config.js';
import { iconSvg, logoSvg, rainbowArcSvg, symbolSvg } from './art.js';
import { THEME_INFO, applyTheme, celebrateFriends, themeDecorations } from './themes.js';

const DIFFICULTY_COPY = {
  easy: { title: 'Easy', blurb: 'Starts with 2 colors, then grows' },
  medium: { title: 'Medium', blurb: '4 colors, a bit quicker' },
  hard: { title: 'Hard', blurb: '4 colors, faster memory fun' },
};

function starsHtml(count, total = 5) {
  const n = Math.max(total, count);
  return Array.from({ length: n }, (_, i) => {
    const empty = i >= count ? ' empty' : '';
    return `<span class="${empty}">${iconSvg('star')}</span>`;
  }).join('');
}

export function createUi({ settingsStore, audio }) {
  const screens = {
    home: document.getElementById('screen-home'),
    difficulty: document.getElementById('screen-difficulty'),
    themes: document.getElementById('screen-themes'),
    settings: document.getElementById('screen-settings'),
    game: document.getElementById('screen-game'),
  };

  const els = {
    homeAge: document.getElementById('home-age-balance'),
    settingsAge: null,
    center: document.getElementById('center-display'),
    feedback: document.getElementById('feedback-banner'),
    sharedStars: document.getElementById('shared-stars'),
    decor: document.getElementById('theme-decor'),
    buttons1: document.getElementById('buttons-1'),
    buttons2: document.getElementById('buttons-2'),
    meta1: document.getElementById('meta-1'),
    meta2: document.getElementById('meta-2'),
    pause: document.getElementById('overlay-pause'),
    exit: document.getElementById('overlay-exit'),
    end: document.getElementById('overlay-end'),
    confetti: document.getElementById('confetti'),
  };

  let confettiTimer = 0;
  let confettiBits = [];

  function fillStaticButtons() {
    document.getElementById('home-logo').innerHTML = logoSvg();
    document.getElementById('home-rainbow').innerHTML = rainbowArcSvg();
    document.getElementById('home-age-icon').innerHTML = iconSvg('balance');
    document.getElementById('btn-together').innerHTML = `${iconSvg('together')} Play Together <span class="start-badge">Start here</span>`;
    document.getElementById('btn-against').innerHTML = `${iconSvg('against')} Play Against Each Other`;
    document.getElementById('btn-practice').innerHTML = `${iconSvg('practice')} Practice`;
    document.getElementById('btn-difficulty').innerHTML = `${iconSvg('difficulty')} Difficulty`;
    document.getElementById('btn-themes').innerHTML = `${iconSvg('themes')} Themes`;
    document.getElementById('btn-settings').innerHTML = `${iconSvg('settings')} Settings`;
    document.querySelectorAll('[data-open="home"]').forEach((btn) => {
      btn.innerHTML = iconSvg('back');
    });
    document.getElementById('btn-pause').innerHTML = iconSvg('pause');
    syncMuteButton();
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, node]) => {
      node.classList.toggle('is-active', key === name);
    });
  }

  function syncAgeToggles() {
    const on = !!settingsStore.get().ageBalancing;
    els.homeAge.setAttribute('aria-pressed', on ? 'true' : 'false');
    const settingsToggle = document.getElementById('settings-age-balance');
    if (settingsToggle) settingsToggle.checked = on;
  }

  function syncMuteButton() {
    const muted = settingsStore.get().muted;
    const btn = document.getElementById('btn-mute');
    btn.innerHTML = iconSvg(muted ? 'mute' : 'sound');
    btn.setAttribute('aria-label', muted ? 'Unmute sounds' : 'Mute sounds');
  }

  function renderDifficulty() {
    const current = settingsStore.get().difficulty;
    document.getElementById('difficulty-choices').innerHTML = Object.entries(DIFFICULTY_COPY)
      .map(([id, copy]) => `
        <button class="choice-btn ${id === current ? 'is-selected' : ''}" data-difficulty="${id}">
          ${iconSvg('difficulty')}
          <span><strong>${copy.title}</strong><br />${copy.blurb}</span>
        </button>
      `)
      .join('');
  }

  function renderThemes() {
    const current = settingsStore.get().theme;
    document.getElementById('theme-choices').innerHTML = Object.values(THEME_INFO)
      .map((theme) => `
        <button class="choice-btn ${theme.id === current ? 'is-selected' : ''}" data-theme-id="${theme.id}">
          <span class="theme-preview">${celebrateFriends(theme.id)}</span>
          <span><strong>${theme.name}</strong><br />${theme.blurb}</span>
        </button>
      `)
      .join('');
  }

  function settingRange(id, label, value, min, max, step = 1) {
    return `
      <div class="setting-row">
        <div class="row-line"><span class="setting-label">${label}</span><strong data-value-for="${id}">${value}</strong></div>
        <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />
      </div>
    `;
  }

  function renderSettings() {
    const s = settingsStore.get();
    document.getElementById('settings-list').innerHTML = `
      <div class="setting-row">
        <div class="row-line">
          <span class="setting-label">Sounds</span>
          <input id="settings-muted" type="checkbox" ${s.muted ? '' : 'checked'} />
        </div>
      </div>
      ${settingRange('settings-volume', 'Volume', Math.round(s.volume * 100), 0, 100)}
      ${settingRange('settings-colors', 'Number of colors', s.colorCount, 2, 4)}
      ${settingRange('settings-illumination', 'Light time (ms)', s.illuminationMs, 280, 1600, 20)}
      ${settingRange('settings-pause', 'Pause between colors (ms)', s.pauseMs, 120, 900, 20)}
      ${settingRange('settings-length', 'Longest pattern', s.maxSequenceLength, 3, 16)}
      ${settingRange('settings-rounds', 'Rounds', s.rounds, 3, 16)}
      ${settingRange('settings-score', 'Stars to win', s.winningScore, 2, 12)}
      <div class="setting-row">
        <div class="row-line">
          <span class="setting-label">Age Balance</span>
          <input id="settings-age-balance" type="checkbox" ${s.ageBalancing ? 'checked' : ''} />
        </div>
      </div>
      <div class="setting-row">
        <div class="row-line">
          <span class="setting-label">Younger sister plays on</span>
          <select id="settings-younger">
            <option value="1" ${s.youngerPlayer === 1 ? 'selected' : ''}>Bottom (or right)</option>
            <option value="2" ${s.youngerPlayer === 2 ? 'selected' : ''}>Top (or left)</option>
          </select>
        </div>
      </div>
      <div class="setting-row">
        <div class="row-line">
          <span class="setting-label">Hard-mode timer</span>
          <input id="settings-timer" type="checkbox" ${s.responseTimerMs > 0 ? 'checked' : ''} />
        </div>
      </div>
      <div class="setting-row">
        <div class="row-line">
          <span class="setting-label">Grow difficulty as you play</span>
          <input id="settings-auto" type="checkbox" ${s.autoDifficulty ? 'checked' : ''} />
        </div>
      </div>
    `;
    els.settingsAge = document.getElementById('settings-age-balance');
  }

  function renderPads(colorCount) {
    const palette = paletteFor(colorCount);
    els.center.innerHTML = palette
      .map((color) => `<div class="center-pad" data-color="${color}">${symbolSvg(COLOR_META[color].symbol)}</div>`)
      .join('');
    const buttons = (player) =>
      palette
        .map(
          (color) => `
            <button class="color-btn" data-player="${player}" data-color="${color}" aria-label="${COLOR_META[color].label}">
              ${symbolSvg(COLOR_META[color].symbol)}
            </button>
          `,
        )
        .join('');
    els.buttons1.innerHTML = buttons(1);
    els.buttons2.innerHTML = buttons(2);
    els.buttons1.classList.toggle('count-2', palette.length === 2);
    els.buttons2.classList.toggle('count-2', palette.length === 2);
    els.buttons1.classList.toggle('count-3', palette.length === 3);
    els.buttons2.classList.toggle('count-3', palette.length === 3);
  }

  function celebrateNewColor(color) {
    document.querySelectorAll(`.color-btn[data-color="${color}"], .center-pad[data-color="${color}"]`).forEach((node) => {
      node.classList.add('is-new-color');
      window.setTimeout(() => node.classList.remove('is-new-color'), 1400);
    });
  }

  function setButtonsEnabled(mode, currentPlayer, enabled) {
    document.querySelectorAll('.color-btn').forEach((btn) => {
      const player = Number(btn.dataset.player);
      let allow = enabled;
      if (mode === 'practice') allow = enabled && player === 1;
      if (mode === 'together') allow = enabled && player === currentPlayer;
      btn.disabled = !allow;
      btn.setAttribute('aria-disabled', allow ? 'false' : 'true');
    });
    document.querySelector('[data-player-zone="2"]').style.opacity = mode === 'practice' ? '0.35' : '1';
  }

  function illuminate(color, on, players = []) {
    document.querySelectorAll(`.color-btn[data-color="${color}"]`).forEach((btn) => {
      btn.classList.toggle('is-lit', on && players.includes(Number(btn.dataset.player)));
    });
    document.querySelectorAll(`.center-pad[data-color="${color}"]`).forEach((pad) => {
      pad.classList.toggle('is-lit', on);
      pad.classList.remove('is-reset');
    });
  }

  function showHint(playerId, color) {
    clearHint();
    document.querySelector(`.color-btn[data-player="${playerId}"][data-color="${color}"]`)?.classList.add('is-hint');
  }

  function clearHint() {
    document.querySelectorAll('.color-btn.is-hint').forEach((btn) => btn.classList.remove('is-hint'));
  }

  function visualReset() {
    document.querySelectorAll('.color-btn').forEach((btn) => btn.classList.remove('is-lit'));
    document.querySelectorAll('.center-pad').forEach((pad) => {
      pad.classList.remove('is-lit');
      pad.classList.add('is-reset');
    });
  }

  function clearLights() {
    clearHint();
    document.querySelectorAll('.color-btn').forEach((btn) => btn.classList.remove('is-lit'));
    document.querySelectorAll('.center-pad').forEach((pad) => {
      pad.classList.remove('is-lit', 'is-reset');
    });
  }

  function renderStars(state) {
    if (state.mode === 'together') {
      els.sharedStars.innerHTML = starsHtml(state.stars.shared, Math.max(5, state.stars.shared));
      const showTurn = state.phase === 'input' || state.phase === 'validating';
      els.meta1.innerHTML = 'Your turn';
      els.meta2.innerHTML = 'Your turn';
      els.meta1.style.visibility = showTurn && state.currentPlayer === 1 ? 'visible' : 'hidden';
      els.meta2.style.visibility = showTurn && state.currentPlayer === 2 ? 'visible' : 'hidden';
    } else if (state.mode === 'against') {
      els.sharedStars.innerHTML = '';
      els.meta1.innerHTML = `<span class="star-row">${starsHtml(state.stars[1], state.settings.winningScore)}</span>`;
      els.meta2.innerHTML = `<span class="star-row">${starsHtml(state.stars[2], state.settings.winningScore)}</span>`;
    } else {
      els.sharedStars.innerHTML = '';
      els.meta1.innerHTML = `Pattern ${state.sequence.length}`;
      els.meta2.innerHTML = '';
    }
  }

  function setFeedback(text) {
    els.feedback.textContent = text || '';
  }

  function openOverlay(name) {
    els.pause.classList.toggle('is-open', name === 'pause');
    els.exit.classList.toggle('is-open', name === 'exit');
    els.end.classList.toggle('is-open', name === 'end');
  }

  function closeOverlays() {
    openOverlay(null);
  }

  function showEnd({ title, copy, theme }) {
    document.getElementById('end-title').textContent = title;
    document.getElementById('end-copy').textContent = copy;
    document.getElementById('celebrate-art').innerHTML = celebrateFriends(theme);
    openOverlay('end');
    burstConfetti();
  }

  // Bumped on every clear so a queued animation frame from an older burst can never draw again.
  let confettiGeneration = 0;

  function clearConfetti() {
    confettiGeneration += 1;
    if (confettiTimer) cancelAnimationFrame(confettiTimer);
    confettiTimer = 0;
    confettiBits = [];
    const canvas = els.confetti;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Stop any celebration immediately: cancels the confetti animation and wipes the canvas.
  function clearCelebration() {
    clearConfetti();
  }

  function burstConfetti() {
    const canvas = els.confetti;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    const colors = ['#ef4d4d', '#3d7dff', '#f0c230', '#3fbf6a', '#ff8ad4', '#7ad0ff'];
    confettiBits = Array.from({ length: 80 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.3,
      r: 4 + Math.random() * 6,
      c: colors[Math.floor(Math.random() * colors.length)],
      v: 1.4 + Math.random() * 2.2,
      a: Math.random() * Math.PI,
    }));
    cancelAnimationFrame(confettiTimer);
    const generation = confettiGeneration;
    const start = performance.now();
    const tick = (now) => {
      if (generation !== confettiGeneration) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confettiBits.forEach((bit) => {
        bit.y += bit.v;
        bit.x += Math.sin(bit.a + now / 400) * 0.8;
        ctx.fillStyle = bit.c;
        ctx.beginPath();
        ctx.arc(bit.x, bit.y, bit.r, 0, Math.PI * 2);
        ctx.fill();
      });
      if (now - start < 2600) confettiTimer = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    confettiTimer = requestAnimationFrame(tick);
  }

  function applyCurrentTheme() {
    const theme = applyTheme(settingsStore.get().theme);
    els.decor.innerHTML = themeDecorations(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'space' ? '#152044' : theme === 'pony' ? '#fde8f3' : '#fff4df');
  }

  fillStaticButtons();
  applyCurrentTheme();
  syncAgeToggles();

  return {
    showScreen,
    renderDifficulty,
    renderThemes,
    renderSettings,
    renderPads,
    celebrateNewColor,
    setButtonsEnabled,
    illuminate,
    showHint,
    clearHint,
    visualReset,
    clearLights,
    renderStars,
    setFeedback,
    openOverlay,
    closeOverlays,
    showEnd,
    applyCurrentTheme,
    syncAgeToggles,
    syncMuteButton,
    burstConfetti,
    clearConfetti,
    clearCelebration,
  };
}
