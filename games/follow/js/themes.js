/** Theme tokens and decorative markup. Mechanics stay the same. */

import { ponySvg, planetSvg, rainbowArcSvg, rocketSvg } from './art.js';

export const THEME_INFO = {
  rainbow: {
    id: 'rainbow',
    name: 'Rainbow',
    blurb: 'Bright colors and a sunny sky',
  },
  pony: {
    id: 'pony',
    name: 'Pony and Unicorn',
    blurb: 'Friendly friends who cheer you on',
  },
  space: {
    id: 'space',
    name: 'Space Adventure',
    blurb: 'Stars, planets, and a happy rocket',
  },
};

export function applyTheme(themeId) {
  const theme = THEME_INFO[themeId] ? themeId : 'rainbow';
  document.documentElement.dataset.theme = theme;
  return theme;
}

export function themeDecorations(themeId) {
  if (themeId === 'pony') {
    return `
      <div class="theme-friend friend-left">${ponySvg('pony')}</div>
      <div class="theme-friend friend-right">${ponySvg('unicorn')}</div>
    `;
  }
  if (themeId === 'space') {
    return `
      <div class="theme-friend friend-left">${rocketSvg()}</div>
      <div class="theme-friend friend-right">${planetSvg('#9b8cff')}</div>
    `;
  }
  return `<div class="theme-friend friend-left theme-rainbow">${rainbowArcSvg()}</div>`;
}

export function celebrateFriends(themeId) {
  if (themeId === 'pony') return `${ponySvg('pony')}${ponySvg('unicorn')}`;
  if (themeId === 'space') return `${rocketSvg()}${planetSvg('#7ad0ff')}`;
  return rainbowArcSvg();
}
