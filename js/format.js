// Number formatting. A missing number is never shown as 0.

const intl = new Intl.NumberFormat('en-US');

export const count = (n) => (n == null ? '–' : intl.format(Math.round(n)));

// One decimal, and a trailing .0 is dropped: $198.2M, $22B.
export function money(n) {
  if (n == null) return '–';
  const units = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [size, unit] of units) {
    // 0.99995 so 999,960,000 reads $1B, not $1000M
    if (Math.abs(n) >= size * 0.99995) return `$${Number((n / size).toFixed(1))}${unit}`;
  }
  return `$${Math.round(n)}`;
}

export function pct(share) {
  if (share == null) return '–';
  const p = share * 100;
  if (p === 0) return '0%';
  if (p > 0 && p < 0.1) return '<0.1%';
  return `${p < 10 ? p.toFixed(1) : p.toFixed(0)}%`;
}

export const escapeHTML = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// "LITTLETON" -> "Littleton"; leaves mixed-case names alone.
export function titleCase(s) {
  if (!s || s !== s.toUpperCase()) return s || '';
  return s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
}
