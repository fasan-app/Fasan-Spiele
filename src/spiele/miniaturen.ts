// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Miniaturen: je Spiel ein kleines Bild des Spielfelds (SVG, 48 × 48), damit man auf einen Blick sieht, was man
// spielt. Nur eigene Zeichnungen, keine fremden Bilder. `min` = typische Dauer einer Runde in Minuten (für den Filter „Kurz“). MPL-2.0

const T = (x: number, y: number, s: number, t: string, f = '#fff', w = 700) =>
  `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${f}" text-anchor="middle" font-family="system-ui,sans-serif">${t}</text>`;
const bg = (f: string) => `<rect width="48" height="48" fill="${f}"/>`;
const raster = (n: number, farbe: (i: number, j: number) => string, rand = 6, luecke = 1.5) => {
  const g = (48 - 2 * rand - (n - 1) * luecke) / n;
  let s = '';
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const f = farbe(i, j);
    if (f) s += `<rect x="${(rand + i * (g + luecke)).toFixed(2)}" y="${(rand + j * (g + luecke)).toFixed(2)}" width="${g.toFixed(2)}" height="${g.toFixed(2)}" rx="${(g / 5).toFixed(2)}" fill="${f}"/>`;
  }
  return s;
};

export const MINI: Record<string, { svg: string; min: number }> = {
  reaktion: { min: 2, svg: bg('#7A2A08') + '<circle cx="24" cy="24" r="17" fill="#E9B23C" opacity=".25"/><circle cx="24" cy="24" r="11" fill="#E9B23C"/><path d="M27 27l9 9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' },
  gruen: { min: 2, svg: bg('#1F2A24') + '<circle cx="17" cy="20" r="9" fill="#2BB673"/><rect x="25" y="23" width="15" height="15" rx="2" fill="#D55E00"/>' },
  wahl: { min: 2, svg: bg('#0B3A5C') + '<path d="M20 14L10 24l10 10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 14l10 10-10 10" fill="none" stroke="#E9B23C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>' },
  farbwort: { min: 2, svg: bg('#F4F2EE') + T(24, 22, 14, 'ROT', '#0072B2', 800) + T(24, 38, 14, 'BLAU', '#D55E00', 800) },
  timing: { min: 2, svg: bg('#103B52') + '<circle cx="24" cy="27" r="14" fill="none" stroke="#56B4E9" stroke-width="3"/><rect x="21" y="8" width="6" height="4" rx="1" fill="#56B4E9"/><path d="M24 27V17" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M24 13a14 14 0 0 1 12 7l-12 7z" fill="#C2410C" opacity=".8"/>' },
  ziele: { min: 2, svg: bg('#1B1B1A') + '<circle cx="30" cy="18" r="10" fill="#C2410C"/><circle cx="30" cy="18" r="6" fill="#fff"/><circle cx="30" cy="18" r="3" fill="#C2410C"/><circle cx="14" cy="34" r="5" fill="#56B4E9" opacity=".6"/>' },
  zahlentafel: { min: 2, svg: bg('#1D4E89') + raster(3, () => 'rgba(255,255,255,.14)') + T(10.8, 18, 8, '7') + T(24, 18, 8, '2') + T(37.2, 18, 8, '9') + T(10.8, 31, 8, '4') + T(24, 31, 8, '1', '#E9B23C') + T(37.2, 31, 8, '6') + T(10.8, 44, 8, '3') + T(24, 44, 8, '8') + T(37.2, 44, 8, '5') },
  zahlen: { min: 3, svg: bg('#4A2260') + T(24, 30, 15, '4 7 2', '#fff', 800) + '<rect x="9" y="35" width="30" height="3" rx="1.5" fill="#E9B23C"/>' },
  leuchtfelder: { min: 3, svg: bg('#2A2A28') + raster(3, (i, j) => (i === 1 && j === 0) || (i === 2 && j === 2) ? '#E9B23C' : '#4A4844') },
  tonfolge: { min: 3, svg: bg('#1B1B1A') + '<path d="M24 24V8a16 16 0 0 1 16 16z" fill="#009E73"/><path d="M24 24h16a16 16 0 0 1-16 16z" fill="#E9B23C" opacity=".55"/><path d="M24 24v16A16 16 0 0 1 8 24z" fill="#D55E00" opacity=".55"/><path d="M24 24H8A16 16 0 0 1 24 8z" fill="#0072B2" opacity=".55"/><circle cx="24" cy="24" r="5" fill="#1B1B1A"/>' },
  nback: { min: 3, svg: bg('#3D1E52') + T(13, 30, 13, 'K', '#fff', 800) + T(24, 30, 13, 'P', 'rgba(255,255,255,.5)', 800) + T(35, 30, 13, 'K', '#56B4E9', 800) + '<path d="M13 36q11 7 22 0" fill="none" stroke="#56B4E9" stroke-width="2"/>' },
  einkauf: { min: 3, svg: bg('#F4F2EE') + '<rect x="10" y="7" width="28" height="34" rx="3" fill="#fff" stroke="#DDD9D2"/>' + [14, 22, 30].map((y, i) => `<rect x="15" y="${y}" width="5" height="5" rx="1" fill="${i < 2 ? '#009E73' : '#DDD9D2'}"/><rect x="23" y="${y + 1}" width="${i === 1 ? 9 : 11}" height="3" rx="1.5" fill="#5C5A56"/>`).join('') },
  einmaleins: { min: 2, svg: bg('#0B3A5C') + T(24, 23, 13, '7·8', '#fff', 800) + T(24, 39, 11, '56', '#E9B23C', 800) },
  kopfrechnen: { min: 2, svg: bg('#7A2A08') + T(16, 22, 13, '+') + T(32, 22, 13, '−', '#E9B23C') + T(16, 39, 13, '×', '#56B4E9') + T(32, 39, 13, '÷') },
  uhr: { min: 2, svg: bg('#F4F2EE') + '<circle cx="24" cy="24" r="17" fill="#fff" stroke="#1B1B1A" stroke-width="2.5"/><path d="M24 24l-7-5" stroke="#1B1B1A" stroke-width="3" stroke-linecap="round"/><path d="M24 24V10" stroke="#C2410C" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="24" r="2" fill="#1B1B1A"/>' },
  morse: { min: 3, svg: bg('#1B1B1A') + '<circle cx="10" cy="20" r="3" fill="#E9B23C"/><rect x="16" y="17.5" width="12" height="5" rx="2.5" fill="#E9B23C"/><circle cx="34" cy="20" r="3" fill="#E9B23C"/>' + T(24, 39, 12, 'R', '#fff', 800) },
  lichter: { min: 4, svg: bg('#1B1B1A') + raster(4, (i, j) => ((i * 7 + j * 3) % 5 < 2 ? '#E9B23C' : '#3A3936'), 6, 2) },
  z2048: { min: 6, svg: bg('#BBADA0') + raster(2, () => '', 5, 3) + [[5, 5, '#EEE4DA', '2', '#776E65'], [25.5, 5, '#F2B179', '8', '#fff'], [5, 25.5, '#F59563', '16', '#fff'], [25.5, 25.5, '#EDC22E', '2048', '#fff']].map(([x, y, f, t, c]) => `<rect x="${x}" y="${y}" width="17.5" height="17.5" rx="2.5" fill="${f}"/>` + T(Number(x) + 8.75, Number(y) + 12.5, String(t).length > 2 ? 5.5 : 9, String(t), String(c), 800)).join('') },
  minen: { min: 5, svg: bg('#5C5A56') + raster(4, (i, j) => (i + j < 3 ? '#E9E6E0' : '#8A8780'), 5, 1.5) + T(15.6, 20.5, 7, '1', '#0072B2', 800) + T(15.6, 31, 7, '2', '#009E73', 800) + '<path d="M35 31v10M35 31l6 3-6 3" stroke="#B3261E" stroke-width="2" fill="#B3261E" stroke-linejoin="round"/>' },
  schiebe: { min: 5, svg: bg('#0B3A5C') + raster(3, (i, j) => (i === 2 && j === 2 ? '' : '#0072B2'), 5, 2) + ['1', '2', '3', '4', '5', '6', '7', '8'].map((t, k) => T(5 + (k % 3) * 14 + 6.7, 5 + Math.floor(k / 3) * 14 + 10, 8, t)).join('') },
  fluten: { min: 4, svg: bg('#fff') + raster(5, (i, j) => (i + j < 4 ? '#009E73' : ['#CC79A7', '#E9B23C', '#0072B2', '#D55E00', '#56B4E9'][(i * 3 + j * 2) % 5]!), 0, 0) },
  bloecke: { min: 4, svg: bg('#1B1B1A') + Array.from({ length: 25 }, (_, k) => { const i = k % 5, j = Math.floor(k / 5); if (j < 1 && i > 1) return ''; const f = ['#0072B2', '#E9B23C', '#D55E00', '#009E73'][(i * 5 + j * 3 + (i > 2 ? 1 : 0)) % 4]; return `<circle cx="${6.8 + i * 8.6}" cy="${6.8 + j * 8.6}" r="3.9" fill="${f}"/>`; }).join('') },
  schlange: { min: 4, svg: bg('#173B2C') + '<path d="M9 38h14V22h10V12" fill="none" stroke="#2BB673" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="33" cy="12" r="1.2" fill="#fff"/><circle cx="14" cy="13" r="4" fill="#D55E00"/>' },
  wortraten: { min: 4, svg: bg('#F4F2EE') + '<ellipse cx="24" cy="17" rx="10" ry="11" fill="#C2410C"/><path d="M24 28v4" stroke="#5C5A56"/>' + T(24, 44, 9, 'B _ U M', '#1B1B1A', 800) },
  atem: { min: 3, svg: bg('#0E3B3A') + '<circle cx="24" cy="24" r="17" fill="#56B4E9" opacity=".18"/><circle cx="24" cy="24" r="12" fill="#56B4E9" opacity=".35"/><circle cx="24" cy="24" r="7" fill="#009E73"/>' },
  buehne: { min: 3, svg: bg('#141024') + '<path d="M18 6h12l12 42H6z" fill="#3B2A5A"/><path d="M22 6v42M26 6v42" stroke="rgba(255,255,255,.18)"/><circle cx="20" cy="18" r="3" fill="#2BB673"/><circle cx="28" cy="27" r="4" fill="#E5484D"/><path d="M16 33v8" stroke="#E9B23C" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="41" r="5" fill="#E9B23C"/><circle cx="32" cy="41" r="5" fill="none" stroke="#3B82F6" stroke-width="2.5"/>' },
  vier: { min: 5, svg: bg('#1D4E89') + Array.from({ length: 20 }, (_, k) => { const i = k % 5, j = Math.floor(k / 5); const f = j === 3 ? (i % 2 ? '#E9B23C' : '#C2410C') : j === 2 && i === 2 ? '#C2410C' : j === 2 && i === 1 ? '#E9B23C' : '#0F2E52'; return `<circle cx="${8 + i * 8}" cy="${12 + j * 8.5}" r="3.4" fill="${f}"/>`; }).join('') },
};

/** Ersatz für Spiele ohne eigene Miniatur: zwei Formen in den Spielfarben. */
export function miniatur(id: string, farben: [string, string]): string {
  return MINI[id]?.svg ?? bg(farben[0]) + `<circle cx="20" cy="22" r="10" fill="${farben[1]}"/><rect x="24" y="24" width="14" height="14" rx="3" fill="#fff" opacity=".85"/>`;
}
