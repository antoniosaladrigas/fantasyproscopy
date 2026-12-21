// Fantasy Pulse logo: a tilted football whose laces are a heartbeat line.
const ball = 'M4.5 24C9 10 39 10 43.5 24C39 38 9 38 4.5 24Z';
const stripes = 'M12.6 15.4Q10.4 24 12.6 32.6M35.4 15.4Q37.6 24 35.4 32.6';
const pulse = 'M14.5 24h4.5l2.4-5 3.8 10 2.7-7.2 1.6 2.2h4';
export function logoMark(className = 'pulse-mark') {
  return `<svg viewBox="0 0 48 48" class="${className}" aria-hidden="true" focusable="false"><rect width="48" height="48" rx="13" fill="var(--logo-tile, #0b0e14)"/><rect x=".5" y=".5" width="47" height="47" rx="12.5" fill="none" stroke="#ffffff" stroke-opacity=".12"/><g transform="rotate(-30 24 24)"><path d="${ball}" fill="var(--accent-volt, #c8f542)"/><path d="${stripes}" fill="none" stroke="var(--logo-tile, #0b0e14)" stroke-width="2.2" stroke-linecap="round"/><path d="${pulse}" fill="none" stroke="var(--logo-tile, #0b0e14)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}
