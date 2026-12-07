// ============================================================
// Build — main.js
// Bootstrap + application facade. Creates the game, controls
// and UI, manages screens, saving/loading, autosave recovery,
// challenges and settings.
// ============================================================
import { BASE_URL, STORAGE } from './config.js';
import { Game } from './game.js';
import { Controls } from './controls.js';
import { UI } from './ui.js';
import { CHALLENGES } from './challenges.js';
import { sound } from './sound.js';
import {
  saveCreation, listCreations, getCreation, deleteCreation,
  clearCreations, writeAutosave, readAutosave,
} from './saving.js';
import { SUGGESTED_NAMES } from './config.js';

const $ = (id) => document.getElementById(id);

class App {
  constructor() {
    this.game = null;
    this.controls = null;
    this.ui = null;
    this.envStates = { playground: null, kingdom: null };
    this.autosaves = { playground: null, kingdom: null };
    this.currentEnv = null;
    this.challengeIndex = -1;
    this.completedChallenges = new Set(this._loadDone());
    this._settledTicks = 0;
    this.soundEnabled = this._loadSetting('build-sound', true);
    this.challengesEnabled = this._loadSetting('build-challenges', true);
    this.snapEnabled = this._loadSetting('build-snap', true);
    this._autosaveTimer = null;
  }

  _loadSetting(key, def) {
    try { const v = localStorage.getItem(key); return v == null ? def : v === '1'; }
    catch (e) { return def; }
  }
  _loadDone() {
    try { return JSON.parse(localStorage.getItem('build-challenges-done') || '[]'); }
    catch (e) { return []; }
  }
  _saveDone() {
    try { localStorage.setItem('build-challenges-done', JSON.stringify([...this.completedChallenges])); }
    catch (e) {}
  }
  _saveSetting(key, val) {
    try { localStorage.setItem(key, val ? '1' : '0'); } catch (e) {}
  }

  async boot() {
    sound.setEnabled(this.soundEnabled);
    // preload artwork (characters + decorations)
    const decorImages = new Map();
    try {
      const { DECORATIONS, decorSrc, loadImage } = await import('./decorations.js');
      const { loadImage: loadImg } = await import('./utils.js');
      const imgs = await Promise.all(DECORATIONS.map(d => loadImg(decorSrc(d))));
      DECORATIONS.forEach((d, i) => decorImages.set(d.id, imgs[i]));
    } catch (e) { /* artwork is optional; game still runs */ }

    // recovery data
    this.autosaves = { playground: null, kingdom: null };
    for (const env of Object.keys(this.autosaves)) {
      try { this.autosaves[env] = await readAutosave(env); } catch (e) { this.autosaves[env] = null; }
    }

    // create game
    const canvas = $('game');
    this.game = new Game(canvas, decorImages);
    this.game.snapEnabled = this.snapEnabled;
    // any touch, key or resize ends the game's low-power mode straight away
    const poke = () => this.game.poke();
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'click', 'wheel']) {
      document.addEventListener(ev, poke, { capture: true, passive: true });
    }
    window.addEventListener('resize', poke);
    window.addEventListener('orientationchange', poke);
    this.controls = new Controls(this.game);
    this.ui = new UI(this.game, this.controls, this);
    this.ui.setSoundIcon(this.soundEnabled);

    this.game.onChallengeWorld = (w) => this._checkChallenge(w);

    this._wireGlobal();
    this._startAutosave();

    // reveal environment screen
    const loading = $('loading-screen');
    loading.style.opacity = '0';
    setTimeout(() => loading.classList.add('hidden'), 500);
    $('env-screen').classList.remove('hidden');

    // env screen buttons
    document.querySelectorAll('.env-card').forEach(card => {
      card.addEventListener('click', () => { sound.resume(); sound.tap(); this.chooseEnvironment(card.dataset.env); });
    });
    $('env-gallery-btn').addEventListener('click', () => { sound.resume(); this.openGallery(); });
    $('env-screen').addEventListener('pointerdown', () => sound.resume(), { once: true });
  }

  _wireGlobal() {
    window.addEventListener('resize', () => this.game && this.game.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.game && this.game.resize(), 250));
    window.addEventListener('pagehide', () => this._autosaveNow());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this._autosaveNow();
    });
    // block iOS rubber-band / context menu
    document.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('gesturestart', e => e.preventDefault());
  }

  // ---------- navigation ----------
  chooseEnvironment(envId) {
    if (this.currentEnv && this.game) {
      this.envStates[this.currentEnv] = this.game.serialize();
    }
    this.enterGame(envId, null);
  }

  enterGame(envId, data) {
    this.currentEnv = envId;
    this.game.setEnvironment(envId);
    // decide what to load
    let loadData = data;
    if (!loadData) loadData = this.envStates[envId];
    const auto = this.autosaves[envId];
    if (!loadData && auto && auto.data) {
      loadData = auto.data;
      // only greet the child if there is actually something to bring back
      this._recovered = ((auto.data.blocks || []).length + (auto.data.decos || []).length) > 0;
    }
    this.game.load(loadData || null);
    if (!loadData) this.game.camera.reset();
    if (this._recovered) { this.ui.showHint('Welcome back! Your building was restored.'); this._recovered = false; }
    else if (!loadData) { /* fresh */ }

    this.ui.setEnvLabel(envId === 'kingdom' ? 'Magical Kingdom' : 'Playground', envId === 'kingdom');
    $('env-screen').classList.add('hidden');
    $('game-screen').classList.remove('hidden');
    this.game.resize();
    this.game.start();

    if (this.challengesEnabled && !this.challengeActive) {
      // don't auto-open; child taps Challenges tab
    }
    this.challengeActive = false;
  }

  goHome() {
    if (this.game && this.currentEnv) {
      this.envStates[this.currentEnv] = this.game.serialize();
      this._autosaveNow();
    }
    this.game.stop();
    this.game.clearSelection();
    this._endChallenge();
    $('game-screen').classList.add('hidden');
    $('env-screen').classList.remove('hidden');
    this.currentEnv = null;
  }

  afterReset() {
    this.envStates[this.currentEnv] = this.game.serialize();
    this._autosaveNow();
  }

  // ---------- sound ----------
  toggleSound() {
    this.setSoundEnabled(!this.soundEnabled);
    this.ui.showHint(this.soundEnabled ? 'Sound on' : 'Sound off');
  }
  setSoundEnabled(on) {
    this.soundEnabled = on;
    sound.setEnabled(on);
    if (on) { sound.resume(); sound.tap(); }
    this.ui.setSoundIcon(on);
    const cb = $('setting-sound'); if (cb) cb.checked = on;
    this._saveSetting('build-sound', on);
  }

  // ---------- settings ----------
  openSettings() { this.ui.openSettingsModal(); }
  setSnapEnabled(on) {
    this.snapEnabled = on;
    this.game.snapEnabled = on;
    this._saveSetting('build-snap', on);
  }
  setChallengesEnabled(on) {
    this.challengesEnabled = on;
    this._saveSetting('build-challenges', on);
    if (!on) this._endChallenge();
  }
  async clearAllCreations() {
    try { await clearCreations(); } catch (e) {}
    this.ui.showHint('Saved creations cleared');
    if (!$('gallery-modal').classList.contains('hidden')) await this.openGallery();
  }

  // ---------- save / load ----------
  openSave() { this.ui.openSaveModal(); }
  async confirmSave(name) {
    const suggested = SUGGESTED_NAMES[(Math.random() * SUGGESTED_NAMES.length) | 0];
    const record = {
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name || suggested,
      env: this.game.env,
      data: this.game.serialize(),
      thumb: this.game.thumbnail(),
    };
    try {
      await saveCreation(record);
      this.ui.showHint('Saved! Tap Home to see My Creations.');
      sound.complete();
    } catch (e) {
      this.ui.showHint('Could not save on this device.');
    }
  }

  // Share (or download) a clean picture of what is on screen.
  async sharePicture(name) {
    const title = name || 'My Creation';
    let blob = null;
    try { blob = await this.game.pictureBlob(); } catch (e) {}
    if (!blob) { this.ui.showHint('Could not make a picture.'); return; }
    const safe = title.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'My Creation';
    const file = new File([blob], safe + '.png', { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // they closed the share sheet
    }
    // No share sheet on this device: save the picture instead.
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    this.ui.showHint('Picture saved!');
  }

  async openGallery() {
    let list = [];
    try { list = await listCreations(); } catch (e) {}
    this.ui.renderGallery(list);
    this.ui.openGalleryModal();
  }

  async loadCreation(id) {
    let rec = null;
    try { rec = await getCreation(id); } catch (e) {}
    if (!rec) { this.ui.showHint('Could not open that creation.'); return; }
    this.ui.closeGallery();
    $('env-screen').classList.add('hidden');
    if (this.currentEnv) this.envStates[this.currentEnv] = this.game.serialize();
    this.enterGame(rec.env || 'playground', rec.data);
    this.ui.showHint('Opened “' + rec.name + '”');
    sound.sparkle();
  }

  async deleteCreation(id) {
    try { await deleteCreation(id); } catch (e) {}
    await this.openGallery();
  }

  // ---------- challenges ----------
  startChallenge(i) {
    if (!this.challengesEnabled) { this.ui.showHint('Challenges are turned off'); return; }
    this.challengeIndex = i;
    this._settledTicks = 0;
    this.challengeActive = true;
    this.ui.showChallenge(CHALLENGES[i]);
    sound.tap();
  }
  nextChallenge() {
    this.challengeIndex = (this.challengeIndex + 1) % CHALLENGES.length;
    this.ui.showChallenge(CHALLENGES[this.challengeIndex]);
    sound.tap();
  }
  _endChallenge() {
    this.challengeIndex = -1;
    this.challengeActive = false;
    if (this.ui) this.ui.hideChallenge();
  }
  endChallenge() { this._endChallenge(); }

  _checkChallenge(world) {
    if (!this.challengeActive || this.challengeIndex < 0) return;
    const ch = CHALLENGES[this.challengeIndex];
    if (this.completedChallenges.has(ch.id)) return;
    // Only count a build once it has stopped moving (about a second), so a
    // collapsing pile can't win a challenge.
    if (!world.settled) { this._settledTicks = 0; return; }
    if (++this._settledTicks < 2) return;
    let ok = false;
    try { ok = ch.test(world); } catch (e) { ok = false; }
    if (ok) {
      this.completedChallenges.add(ch.id);
      this._saveDone();
      this.ui.markChallengeDone(ch.id);
      this.ui.showHint('You did it! ⭐ ' + ch.name);
      sound.complete();
      this.game._sparkleBurst();
      this.game.confettiBurst();
    }
  }

  // ---------- autosave ----------
  _startAutosave() {
    this._autosaveTimer = setInterval(() => this._autosaveNow(), 6000);
  }
  _autosaveNow() {
    if (!this.game || !this.currentEnv) return;
    const payload = { env: this.currentEnv, data: this.game.serialize() };
    try { writeAutosave(payload); this.autosaves[payload.env] = payload; } catch (e) {}
  }
}

// ---------- service worker (base-path aware) ----------
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const swUrl = new URL('../sw.js', import.meta.url).href;
    navigator.serviceWorker.register(swUrl).catch(() => {});
  } catch (e) {}
}

// ---------- go ----------
const app = new App();
window.__BUILD_APP__ = app;
registerSW();
app.boot().catch(err => {
  console.error('Build failed to start:', err);
  const l = document.getElementById('loading-screen');
  if (l) l.innerHTML = '<div style="color:#fff;font-size:18px;padding:20px;text-align:center">Oops! Could not start.<br>' + (err && err.message ? err.message : '') + '</div>';
});