/** Original SVG artwork for symbols, icons, and theme characters. */

export function symbolSvg(symbol) {
  const common = 'viewBox="0 0 64 64" aria-hidden="true" focusable="false"';
  if (symbol === 'circle') {
    return `<svg ${common}><circle cx="32" cy="32" r="18" fill="currentColor"/></svg>`;
  }
  if (symbol === 'star') {
    return `<svg ${common}><path fill="currentColor" d="M32 6.5 39.4 23l18.1 1.7-13.7 12 4.1 17.7L32 45.6 16.1 54.4l4.1-17.7-13.7-12L24.6 23z"/></svg>`;
  }
  if (symbol === 'heart') {
    return `<svg ${common}><path fill="currentColor" d="M32 52 14.8 35.2C9.6 30 9.6 21.6 14.8 16.4c4.4-4.4 11.2-4.2 15.2.4L32 19.2l2-2.4c4-4.6 10.8-4.8 15.2-.4 5.2 5.2 5.2 13.6 0 18.8z"/></svg>`;
  }
  return `<svg ${common}><path fill="currentColor" d="M32 6 56 32 32 58 8 32z"/></svg>`;
}

export function iconSvg(name) {
  const common = 'viewBox="0 0 64 64" aria-hidden="true" focusable="false"';
  const icons = {
    together: `<svg ${common}><circle cx="22" cy="24" r="8" fill="currentColor"/><circle cx="42" cy="24" r="8" fill="currentColor"/><path fill="currentColor" d="M10 50c1.5-9 7-14 12-14s10.5 5 12 14H10zm20 0c1.5-9 7-14 12-14s10.5 5 12 14H30z"/></svg>`,
    against: `<svg ${common}><path fill="currentColor" d="M18 14 30 32 18 50h8l12-18L26 14z"/><path fill="currentColor" d="M34 14 46 32 34 50h8l12-18L42 14z"/></svg>`,
    practice: `<svg ${common}><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="6"/><path fill="currentColor" d="M28 22h8v14h-8zM28 40h8v6h-8z"/></svg>`,
    difficulty: `<svg ${common}><rect x="12" y="36" width="10" height="16" rx="3" fill="currentColor"/><rect x="27" y="26" width="10" height="26" rx="3" fill="currentColor"/><rect x="42" y="14" width="10" height="38" rx="3" fill="currentColor"/></svg>`,
    themes: `<svg ${common}><circle cx="24" cy="24" r="10" fill="currentColor"/><circle cx="42" cy="28" r="8" fill="currentColor" opacity=".75"/><circle cx="30" cy="44" r="9" fill="currentColor" opacity=".55"/></svg>`,
    settings: `<svg ${common}><path fill="currentColor" d="M28 8h8l2 8 7 3 7-4 6 6-4 7 3 7 8 2v8l-8 2-3 7 4 7-6 6-7-4-7 3-2 8h-8l-2-8-7-3-7 4-6-6 4-7-3-7-8-2v-8l8-2 3-7-4-7 6-6 7 4 7-3z"/><circle cx="32" cy="32" r="8" fill="#fff"/></svg>`,
    star: `<svg ${common}><path fill="currentColor" d="M32 6.5 39.4 23l18.1 1.7-13.7 12 4.1 17.7L32 45.6 16.1 54.4l4.1-17.7-13.7-12L24.6 23z"/></svg>`,
    pause: `<svg ${common}><rect x="18" y="14" width="10" height="36" rx="3" fill="currentColor"/><rect x="36" y="14" width="10" height="36" rx="3" fill="currentColor"/></svg>`,
    home: `<svg ${common}><path fill="currentColor" d="M32 10 8 32h8v20h12V38h8v14h12V32h8z"/></svg>`,
    mute: `<svg ${common}><path fill="currentColor" d="M12 26h10l12-10v32L22 38H12z"/><path stroke="currentColor" stroke-width="5" d="M42 24 54 40M54 24 42 40"/></svg>`,
    sound: `<svg ${common}><path fill="currentColor" d="M12 26h10l12-10v32L22 38H12z"/><path fill="none" stroke="currentColor" stroke-width="4" d="M42 24c6 5 6 11 0 16M48 18c10 8 10 20 0 28"/></svg>`,
    back: `<svg ${common}><path fill="currentColor" d="M38 12 18 32l20 20 6-6-14-14 14-14z"/></svg>`,
    replay: `<svg ${common}><path fill="currentColor" d="M32 12a20 20 0 1 1-18 11h8a12 12 0 1 0 10-7v8L18 16l14-12z"/></svg>`,
    balance: `<svg ${common}><path fill="currentColor" d="M30 10h4v8h14v4H34v28h10v4H20v-4h10V22H16v-4h14z"/><circle cx="18" cy="34" r="8" fill="currentColor"/><circle cx="46" cy="34" r="8" fill="currentColor"/></svg>`,
  };
  return icons[name] || icons.star;
}

export function logoSvg() {
  return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <rect x="8" y="8" width="104" height="104" rx="28" fill="#fff6e8"/>
    <rect x="22" y="50" width="22" height="22" rx="6" fill="#ef4d4d"/>
    <rect x="49" y="50" width="22" height="22" rx="6" fill="#3d7dff"/>
    <rect x="76" y="50" width="22" height="22" rx="6" fill="#f2c230"/>
    <path d="M28 42c10-16 54-16 64 0" fill="none" stroke="#7ad36a" stroke-width="6" stroke-linecap="round"/>
    <circle cx="60" cy="30" r="7" fill="#ff8ad4"/>
  </svg>`;
}

export function ponySvg(kind = 'pony') {
  const mane = kind === 'unicorn' ? '#ff8ad4' : '#f0b15a';
  const horn = kind === 'unicorn'
    ? '<path d="M78 18 86 4l4 16z" fill="#ffe08a" stroke="#e0b84a" stroke-width="1.5"/>'
    : '';
  return `<svg viewBox="0 0 120 100" aria-hidden="true" focusable="false">
    <ellipse cx="58" cy="86" rx="34" ry="8" fill="rgba(0,0,0,.08)"/>
    <ellipse cx="52" cy="62" rx="30" ry="20" fill="#f7efe4"/>
    <circle cx="78" cy="42" r="18" fill="#f7efe4"/>
    ${horn}
    <path d="M66 30c8-16 28-16 30 2-10-4-20-2-30-2z" fill="${mane}"/>
    <circle cx="84" cy="40" r="3" fill="#3a2a28"/>
    <circle cx="90" cy="48" r="2.2" fill="#e89aa8"/>
    <path d="M40 78c2 10 8 12 10 4M62 78c2 10 8 12 10 4" stroke="#e2d2c2" stroke-width="6" stroke-linecap="round"/>
    <path d="M24 58c-10 2-14 10-8 14" fill="none" stroke="${mane}" stroke-width="6" stroke-linecap="round"/>
  </svg>`;
}

export function rocketSvg() {
  return `<svg viewBox="0 0 80 120" aria-hidden="true" focusable="false">
    <path d="M40 8c16 16 20 40 20 58H20C20 48 24 24 40 8z" fill="#f4f7ff"/>
    <circle cx="40" cy="48" r="10" fill="#7ad0ff"/>
    <path d="M20 66 8 92l16-8zM60 66l12 26-16-8z" fill="#ff7a7a"/>
    <path d="M32 78h16l-4 22h-8z" fill="#ffd36a"/>
    <path d="M36 100c2 10 6 14 8 0" fill="#ff9a4a"/>
  </svg>`;
}

export function planetSvg(hue = '#7ad0ff') {
  return `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
    <circle cx="40" cy="40" r="22" fill="${hue}"/>
    <ellipse cx="40" cy="42" rx="34" ry="8" fill="none" stroke="#ffe08a" stroke-width="4"/>
    <circle cx="32" cy="34" r="5" fill="rgba(255,255,255,.35)"/>
  </svg>`;
}

export function rainbowArcSvg() {
  return `<svg viewBox="0 0 220 124" aria-hidden="true" focusable="false" overflow="visible">
    <path d="M20 108a90 90 0 0 1 180 0" fill="none" stroke="#ef4d4d" stroke-width="8" stroke-linecap="round"/>
    <path d="M32 108a78 78 0 0 1 156 0" fill="none" stroke="#f2c230" stroke-width="8" stroke-linecap="round"/>
    <path d="M44 108a66 66 0 0 1 132 0" fill="none" stroke="#3d7dff" stroke-width="8" stroke-linecap="round"/>
    <path d="M56 108a54 54 0 0 1 108 0" fill="none" stroke="#7ad36a" stroke-width="8" stroke-linecap="round"/>
  </svg>`;
}
