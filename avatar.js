const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function playerAvatar(name, position = '') {
  const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
  return `<span class="player-avatar" aria-label="${escapeHtml(name || 'Player')}" title="${escapeHtml(position)}">${escapeHtml(initials)}</span>`;
}
