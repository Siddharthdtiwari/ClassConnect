// Draws an initial on a coloured circle as an inline image, so no outside service is needed.
export function placeholderAvatar(text, bg = 'ffffff') {
  const letter = String(text ?? '?').trim().charAt(0).toUpperCase() || '?';
  const safe = letter.replace(/[<>&"']/g, '?');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="#${bg}"/><text x="64" y="64" dy=".35em" text-anchor="middle" font-family="Arial,sans-serif" font-size="56" font-weight="700" fill="#5d3a9b">${safe}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
