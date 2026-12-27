/** Independent pointer tracking so two children can play at once. */

export function createInputController({
  onColorPress,
  lockoutMs = 90,
  now = () => Date.now(),
} = {}) {
  const activePointers = new Map();
  const lastPressByPlayer = { 1: -Infinity, 2: -Infinity };

  function playerFromTarget(target) {
    const button = target?.closest?.('[data-color][data-player]');
    if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return null;
    return {
      button,
      playerId: Number(button.dataset.player),
      color: button.dataset.color,
    };
  }

  function press(playerId, color, button) {
    const t = now();
    if (t - lastPressByPlayer[playerId] < lockoutMs) return false;
    lastPressByPlayer[playerId] = t;
    if (button) {
      button.classList.add('is-pressed');
      window.setTimeout(() => button.classList.remove('is-pressed'), 160);
    }
    onColorPress?.(playerId, color, button);
    return true;
  }

  function onPointerDown(event) {
    const hit = playerFromTarget(event.target);
    if (!hit) return;
    event.preventDefault();
    if (activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, hit);
    try {
      hit.button.setPointerCapture?.(event.pointerId);
    } catch {
      // Capture is optional.
    }
    press(hit.playerId, hit.color, hit.button);
  }

  function endPointer(event) {
    const hit = activePointers.get(event.pointerId);
    if (!hit) return;
    activePointers.delete(event.pointerId);
    hit.button.classList.remove('is-pressed');
  }

  function bind(root) {
    root.addEventListener('pointerdown', onPointerDown, { passive: false });
    root.addEventListener('pointerup', endPointer);
    root.addEventListener('pointercancel', endPointer);
    root.addEventListener('lostpointercapture', endPointer);
  }

  function unbind(root) {
    root.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('pointerup', endPointer);
    root.removeEventListener('pointercancel', endPointer);
    root.removeEventListener('lostpointercapture', endPointer);
  }

  function reset() {
    activePointers.clear();
    lastPressByPlayer[1] = -Infinity;
    lastPressByPlayer[2] = -Infinity;
  }

  return {
    bind,
    unbind,
    reset,
    press,
    getActivePointerCount() {
      return activePointers.size;
    },
    simulatePointerDown(pointerId, playerId, color, button = null) {
      if (activePointers.has(pointerId)) return false;
      activePointers.set(pointerId, { button, playerId, color });
      return press(playerId, color, button);
    },
    simulatePointerUp(pointerId) {
      activePointers.delete(pointerId);
    },
  };
}

export function lockViewportGestures(target = document) {
  const block = (event) => {
    event.preventDefault();
  };
  target.addEventListener('gesturestart', block, { passive: false });
  target.addEventListener('gesturechange', block, { passive: false });
  target.addEventListener('gestureend', block, { passive: false });
  target.addEventListener('dblclick', block, { passive: false });
  target.addEventListener('contextmenu', block);
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) event.preventDefault();
    },
    { passive: false },
  );
}
