/** Sequence generation. Existing colors are preserved when a sequence grows. */

export function createRng(seed = Date.now()) {
  let t = seed >>> 0;
  return function rng() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickColor(palette, rng = Math.random) {
  if (!palette.length) throw new Error('Palette is empty');
  const index = Math.min(palette.length - 1, Math.floor(rng() * palette.length));
  return palette[index];
}

export function createSequence(palette, rng = Math.random) {
  return [pickColor(palette, rng)];
}

export function extendSequence(sequence, palette, rng = Math.random) {
  return sequence.concat(pickColor(palette, rng));
}

export function hasConsecutiveRepeat(sequence, index) {
  return index > 0 && sequence[index] === sequence[index - 1];
}

export function sequencesEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every((color, i) => color === b[i]);
}
