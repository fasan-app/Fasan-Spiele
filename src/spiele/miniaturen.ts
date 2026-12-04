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
  mauerbrecher: { min: 4, svg: bg('#0E1230') + [0, 1, 2].map((j) => [0, 1, 2, 3].map((i) => `<rect x="${5 + i * 10}" y="${7 + j * 6}" width="8.5" height="4.5" rx="1" fill="${['#E5484D', '#E9B23C', '#3B82F6'][j]}"/>`).join('')).join('') + '<circle cx="28" cy="31" r="2.6" fill="#FFD166"/><rect x="15" y="39" width="16" height="3.5" rx="1.75" fill="#F8FAFC"/>' },
  paddel: { min: 4, svg: bg('#0B3B2E') + '<rect x="3" y="3" width="42" height="42" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.2"/><path d="M3 24h42" stroke="rgba(255,255,255,.6)" stroke-dasharray="3 3"/><rect x="12" y="8" width="13" height="3" rx="1.5" fill="#FF8A4C"/><rect x="22" y="37" width="13" height="3" rx="1.5" fill="#fff"/><circle cx="27" cy="27" r="2.6" fill="#FFE066"/>' },
  weltraum: { min: 4, svg: bg('#03040A') + '<ellipse cx="12" cy="13" rx="7" ry="3" fill="#E5484D"/><path d="M19 15a5 5 0 0 1 10 0z" fill="#A855F7"/><path d="M36 9l5 5-5 5-5-5z" fill="#3B82F6"/>' + '<path d="M24 32l6 8h-12z" fill="#E2E8F0"/><rect x="23" y="20" width="2" height="6" fill="#FFD166"/><rect x="6" y="28" width="8" height="4" fill="#2BB673" opacity=".7"/><rect x="34" y="28" width="8" height="4" fill="#2BB673" opacity=".7"/>' },
  stadtschutz: { min: 4, svg: bg('#1B1330') + '<path d="M6 4L14 30M40 2L30 26" stroke="#FF6B5E" stroke-width="1.5"/><path d="M24 44L30 26" stroke="#56B4E9" stroke-width="1.2"/><circle cx="30" cy="26" r="7" fill="#FFD166" opacity=".85"/><circle cx="30" cy="26" r="3" fill="#fff"/><path d="M4 44h40" stroke="#4A3A2A" stroke-width="4"/><rect x="8" y="37" width="3" height="5" fill="#56B4E9"/><rect x="12" y="35" width="3" height="7" fill="#56B4E9"/><rect x="36" y="37" width="3" height="5" fill="#56B4E9"/>' },
  flattern: { min: 3, svg: bg('#7CC6F2') + '<rect x="30" y="0" width="9" height="15" fill="#3FAE6E"/><rect x="30" y="30" width="9" height="18" fill="#3FAE6E"/><ellipse cx="16" cy="23" rx="7" ry="5.5" fill="#E9B23C"/><circle cx="19" cy="21" r="2" fill="#fff"/><path d="M22 23l4 1-4 2z" fill="#E5484D"/>' },
  wuestenlauf: { min: 3, svg: bg('#F6C98E') + '<circle cx="38" cy="10" r="5" fill="#F4A259"/><rect x="0" y="36" width="48" height="12" fill="#C98B4F"/><rect x="31" y="25" width="5" height="11" rx="2" fill="#3F8F4F"/><rect x="10" y="20" width="10" height="11" rx="3" fill="#C2410C"/><path d="M10 23l-6-2 6 5z" fill="#C2410C"/><path d="M20 22l4 2-4 2z" fill="#fff"/>' },
  tauziehen: { min: 2, svg: bg('#1D4E89') + '<rect x="0" y="24" width="48" height="24" fill="#C2410C"/><rect x="22" y="0" width="4" height="48" fill="#D9B26A"/><circle cx="24" cy="30" r="6" fill="#fff" stroke="#E9B23C" stroke-width="2.5"/>' },
  kartoffel: { min: 5, svg: bg('#2A1B12') + '<ellipse cx="24" cy="28" rx="13" ry="10" fill="#C9965A"/><circle cx="19" cy="25" r="1.4" fill="#8A6236"/><circle cx="28" cy="31" r="1.2" fill="#8A6236"/><path d="M30 19q4-8 9-9" stroke="#D9B26A" stroke-width="2" fill="none"/><circle cx="39" cy="10" r="3" fill="#FFD166"/><circle cx="39" cy="10" r="5.5" fill="#E5484D" opacity=".4"/>' },
  gluecksrad: { min: 1, svg: bg('#1B1B1A') + '<path d="M24 26 L24.0 8.0 A18 18 0 0 1 39.6 17.0Z" fill="#E5484D"/><path d="M24 26 L39.6 17.0 A18 18 0 0 1 39.6 35.0Z" fill="#E9B23C"/><path d="M24 26 L39.6 35.0 A18 18 0 0 1 24.0 44.0Z" fill="#2BB673"/><path d="M24 26 L24.0 44.0 A18 18 0 0 1 8.4 35.0Z" fill="#3B82F6"/><path d="M24 26 L8.4 35.0 A18 18 0 0 1 8.4 17.0Z" fill="#A855F7"/><path d="M24 26 L8.4 17.0 A18 18 0 0 1 24.0 8.0Z" fill="#F28C28"/><circle cx="24" cy="26" r="4" fill="#F4F2EE"/><path d="M20 3h8l-4 8z" fill="#F4F2EE"/>' },
  buehne: { min: 3, svg: bg('#141024') + '<path d="M18 6h12l12 42H6z" fill="#3B2A5A"/><path d="M22 6v42M26 6v42" stroke="rgba(255,255,255,.18)"/><circle cx="20" cy="18" r="3" fill="#2BB673"/><circle cx="28" cy="27" r="4" fill="#E5484D"/><path d="M16 33v8" stroke="#E9B23C" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="41" r="5" fill="#E9B23C"/><circle cx="32" cy="41" r="5" fill="none" stroke="#3B82F6" stroke-width="2.5"/>' },
  vier: { min: 5, svg: bg('#1D4E89') + Array.from({ length: 20 }, (_, k) => { const i = k % 5, j = Math.floor(k / 5); const f = j === 3 ? (i % 2 ? '#E9B23C' : '#C2410C') : j === 2 && i === 2 ? '#C2410C' : j === 2 && i === 1 ? '#E9B23C' : '#0F2E52'; return `<circle cx="${8 + i * 8}" cy="${12 + j * 8.5}" r="3.4" fill="${f}"/>`; }).join('') },
};

/** Ersatz für Spiele ohne eigene Miniatur: zwei Formen in den Spielfarben. */
export function miniatur(id: string, farben: [string, string]): string {
  return MINI[id]?.svg ?? bg(farben[0]) + `<circle cx="20" cy="22" r="10" fill="${farben[1]}"/><rect x="24" y="24" width="14" height="14" rx="3" fill="#fff" opacity=".85"/>`;
}
