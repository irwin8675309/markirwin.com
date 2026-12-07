// ============================================================
// Build — ui.js
// Wires the DOM: tray (blocks / decorations / challenges),
// toolbars, side actions, modals, gallery, settings, hints.
// Delegates higher-level flows to the `app` facade (main.js).
// ============================================================
import { BLOCKS, BLOCK_CATEGORIES, renderBlockPreview } from './blocks.js';
import { DECORATIONS, DECOR_CATEGORIES, decorSrc } from './decorations.js';
import { CHALLENGES } from './challenges.js';
import { PALETTE, PALETTE_ORDER, SUGGESTED_NAMES } from './config.js';
import { sound } from './sound.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game, controls, app) {
    this.game = game;
    this.controls = controls;
    this.app = app;
    this.currentTab = 'blocks';
    this._hintTimer = null;

    this._cacheDom();
    this._buildTray();
    this._wireTopBar();
    this._wireSideActions();
    this._wireTabs();
    this._wireModals();
    this._buildColorBar();

    this.game.undo.onChange = (canUndo, canRedo) => {
      this.dom.undo.disabled = !canUndo;
      this.dom.redo.disabled = !canRedo;
    };
    this.dom.undo.disabled = true;
    this.dom.redo.disabled = true;
  }

  _cacheDom() {
    this.dom = {
      undo: $('btn-undo'), redo: $('btn-redo'),
      sound: $('btn-sound'),
      envIndicator: $('env-indicator'),
      tray: $('tray'),
      hint: $('hint'),
      challengeBanner: $('challenge-banner'),
      challengeArt: $('challenge-art'),
      challengeText: $('challenge-text'),
      galleryGrid: $('gallery-grid'),
      saveNameInput: $('save-name-input'),
    };
  }

  // ---------- colour bar (shown while a block is selected) ----------
  _buildColorBar() {
    const bar = $('color-bar');
    bar.innerHTML = '';
    for (const key of PALETTE_ORDER) {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.dataset.color = key;
      b.style.background = PALETTE[key];
      b.setAttribute('aria-label', key);
      b.addEventListener('click', () => this.game.recolorSelected(key));
      bar.appendChild(b);
    }
    this.game.onSelectionChange = (sel) => {
      const isBlock = !!sel && sel.kind === 'block';
      bar.classList.toggle('hidden', !isBlock);
      if (isBlock) {
        bar.querySelectorAll('.swatch').forEach(n =>
          n.classList.toggle('current', n.dataset.color === sel.color));
      }
    };
  }

  // ---------- tray ----------
  _buildTray() {
    const tray = this.dom.tray;
    tray.innerHTML = '';
    if (this.currentTab === 'blocks') this._buildBlockTray(tray);
    else if (this.currentTab === 'decor') this._buildDecorTray(tray);
    else this._buildChallengeTray(tray);
  }

  _buildBlockTray(tray) {
    for (const cat of BLOCK_CATEGORIES) {
      const items = BLOCKS.filter(b => b.cat === cat.id);
      if (!items.length) continue;
      const label = document.createElement('div');
      label.className = 'tray-section-label';
      label.textContent = cat.label;
      tray.appendChild(label);
      for (const def of items) {
        tray.appendChild(this._blockItem(def));
      }
    }
  }

  _blockItem(def) {
    const el = document.createElement('div');
    el.className = 'tray-item';
    el.dataset.defId = def.id;
    const c = renderBlockPreview(def, 60);
    el.appendChild(c);
    el.addEventListener('pointerdown', (e) => {
      this._selectTrayItem(el);
      this.controls.startSpawn(def.id, def.color, e);
    });
    return el;
  }

  _buildDecorTray(tray) {
    for (const cat of DECOR_CATEGORIES) {
      const items = DECORATIONS.filter(d => d.cat === cat.id);
      if (!items.length) continue;
      const label = document.createElement('div');
      label.className = 'tray-section-label';
      label.textContent = cat.label;
      tray.appendChild(label);
      for (const def of items) {
        const el = document.createElement('div');
        el.className = 'tray-item deco-item';
        el.dataset.defId = def.id;
        const img = document.createElement('img');
        img.src = decorSrc(def);
        img.alt = def.name;
        el.appendChild(img);
        el.addEventListener('pointerdown', (e) => {
          this._selectTrayItem(el);
          this.controls.startSpawnDeco(def.id, e);
        });
        tray.appendChild(el);
      }
    }
  }

  _buildChallengeTray(tray) {
    CHALLENGES.forEach((ch, i) => {
      const el = document.createElement('div');
      el.className = 'challenge-card';
      el.dataset.challenge = ch.id;
      if (this.app.completedChallenges.has(ch.id)) el.classList.add('done');
      el.innerHTML = `<div class="cc-art">${ch.icon}</div><div class="cc-name">${ch.name}</div>`;
      el.addEventListener('pointerdown', (e) => {
        this.app.startChallenge(i);
      });
      tray.appendChild(el);
    });
  }

  _selectTrayItem(el) {
    this.dom.tray.querySelectorAll('.tray-item.selected')
      .forEach(n => n.classList.remove('selected'));
    el.classList.add('selected');
    sound.tap();
    clearTimeout(this._selTimer);
    this._selTimer = setTimeout(() => el.classList.remove('selected'), 1200);
  }

  _wireTabs() {
    document.querySelectorAll('.tray-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tray-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.currentTab = tab.dataset.tab;
        this.dom.tray.scrollLeft = 0;
        this._buildTray();
        sound.tap();
      });
    });
  }

  // ---------- top bar ----------
  _wireTopBar() {
    $('btn-home').addEventListener('click', () => { sound.tap(); this.app.goHome(); });
    this.dom.undo.addEventListener('click', () => this.game.undoAction());
    this.dom.redo.addEventListener('click', () => this.game.redoAction());
    $('btn-save').addEventListener('click', () => { sound.tap(); this.app.openSave(); });
    $('btn-reset').addEventListener('click', () => { sound.tap(); this._open('reset-modal'); });
    this._wireHoldToOpenSettings($('btn-settings'));
    this._wireHoldToOpenSettings($('env-settings-btn'));
    this.dom.sound.addEventListener('click', () => this.app.toggleSound());
  }

  // The grown-ups panel needs a press-and-hold, so a child can't open it by tapping.
  _wireHoldToOpenSettings(btn) {
    let timer = null;
    const cancel = () => { clearTimeout(timer); timer = null; btn.classList.remove('holding'); };
    btn.addEventListener('pointerdown', () => {
      cancel();
      btn.classList.add('holding');
      timer = setTimeout(() => {
        timer = null;
        btn.classList.remove('holding');
        sound.tap();
        this.app.openSettings();
      }, 1500);
    });
    btn.addEventListener('pointerup', () => {
      if (timer) { cancel(); this.showHint('Grown-ups: press and hold'); }
    });
    btn.addEventListener('pointerleave', cancel);
    btn.addEventListener('pointercancel', cancel);
  }

  _wireSideActions() {
    $('btn-rotate').addEventListener('click', () => this.game.rotateSelected(1));
    $('btn-duplicate').addEventListener('click', () => this.game.duplicateSelected());
    $('btn-delete').addEventListener('click', () => this.game.deleteSelected());
    $('btn-knock').addEventListener('click', () => this.game.knockDown());
    $('btn-camera').addEventListener('click', () => { this.game.camera.reset(); sound.tap(); this.showHint('Camera reset'); });
  }

  // ---------- modals ----------
  _wireModals() {
    // save
    document.querySelectorAll('.name-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        this.dom.saveNameInput.value = chip.dataset.name;
        sound.tap();
      });
    });
    $('save-cancel').addEventListener('click', () => this._close('save-modal'));
    $('save-share').addEventListener('click', () => {
      const name = this.dom.saveNameInput.value.trim();
      this._close('save-modal');
      this.app.sharePicture(name);
    });
    $('save-confirm').addEventListener('click', () => {
      const name = this.dom.saveNameInput.value.trim();
      this._close('save-modal');
      this.app.confirmSave(name);
    });
    // gallery
    $('gallery-close').addEventListener('click', () => this._close('gallery-modal'));
    // settings
    $('settings-close').addEventListener('click', () => this._close('settings-modal'));
    $('setting-sound').addEventListener('change', (e) => this.app.setSoundEnabled(e.target.checked));
    $('setting-challenges').addEventListener('change', (e) => this.app.setChallengesEnabled(e.target.checked));
    $('setting-snap').addEventListener('change', (e) => this.app.setSnapEnabled(e.target.checked));
    $('setting-night').addEventListener('change', (e) => this.game.setNight(e.target.checked));
    $('setting-clear').addEventListener('click', () => {
      if (confirm('Delete ALL saved creations? This cannot be undone.')) {
        this.app.clearAllCreations();
      }
    });
    // reset
    $('reset-cancel').addEventListener('click', () => this._close('reset-modal'));
    $('reset-confirm').addEventListener('click', () => {
      this._close('reset-modal');
      this.game.reset();
      this.app.afterReset();
      this.showHint('All clear! Build something new.');
    });
    // challenge banner
    $('challenge-close').addEventListener('click', () => this.app.endChallenge());
    $('challenge-next').addEventListener('click', () => this.app.nextChallenge());

    // tap backdrop to close
    document.querySelectorAll('.modal').forEach(m => {
      m.addEventListener('pointerdown', (e) => {
        if (e.target === m && m.id !== 'reset-modal') this._close(m.id);
      });
    });
  }

  _open(id) { $(id).classList.remove('hidden'); }
  _close(id) { $(id).classList.add('hidden'); }

  openSaveModal() {
    this.dom.saveNameInput.value = '';
    this._open('save-modal');
  }
  openGalleryModal() { this._open('gallery-modal'); }
  openSettingsModal() {
    $('setting-sound').checked = this.app.soundEnabled;
    $('setting-challenges').checked = this.app.challengesEnabled;
    $('setting-snap').checked = this.app.snapEnabled;
    $('setting-night').checked = this.game.night;
    this._open('settings-modal');
  }
  closeGallery() { this._close('gallery-modal'); }

  // ---------- gallery rendering ----------
  renderGallery(list) {
    const grid = this.dom.galleryGrid;
    grid.innerHTML = '';
    if (!list.length) {
      grid.innerHTML = '<div class="gallery-empty">No creations yet. Build something and tap Save!</div>';
      return;
    }
    for (const rec of list) {
      const item = document.createElement('div');
      item.className = 'gallery-item';
      const img = document.createElement('img');
      img.src = rec.thumb || '';
      img.alt = rec.name;
      item.appendChild(img);
      const name = document.createElement('div');
      name.className = 'gi-name';
      name.textContent = rec.name;
      item.appendChild(name);
      const del = document.createElement('button');
      del.className = 'gi-del';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Delete ' + rec.name);
      // click (not pointerdown) + a confirmation, so a stray touch can't erase a creation
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('Delete “' + rec.name + '”? This cannot be undone.')) {
          this.app.deleteCreation(rec.id);
        }
      });
      item.appendChild(del);
      // click only fires for a real tap, so scrolling the gallery won't open a creation
      item.addEventListener('click', (e) => {
        if (e.target === del) return;
        this.app.loadCreation(rec.id);
      });
      grid.appendChild(item);
    }
  }

  // ---------- misc ----------
  setEnvLabel(envName, isKingdom) {
    this.dom.envIndicator.textContent = envName;
    this.dom.envIndicator.classList.toggle('kingdom', !!isKingdom);
  }
  setSoundIcon(on) {
    this.dom.sound.classList.toggle('muted', !on);
  }
  showHint(text, ms = 1800) {
    this.dom.hint.textContent = text;
    this.dom.hint.classList.remove('hidden');
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => this.dom.hint.classList.add('hidden'), ms);
  }
  showChallenge(ch) {
    this.dom.challengeArt.innerHTML = ch.icon;
    this.dom.challengeText.textContent = ch.text;
    this.dom.challengeBanner.classList.remove('hidden');
    // mark done cards
    this.dom.tray.querySelectorAll('.challenge-card').forEach(c => {
      c.classList.toggle('done', this.app.completedChallenges.has(c.dataset.challenge));
    });
  }
  hideChallenge() { this.dom.challengeBanner.classList.add('hidden'); }
  markChallengeDone(id) {
    const card = this.dom.tray.querySelector(`.challenge-card[data-challenge="${id}"]`);
    if (card) card.classList.add('done');
  }
}