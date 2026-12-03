// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Phase 0: dasselbe Probe-Brett wie in app/lib/main.dart, aber ohne Flutter (Canvas 2D, reines JavaScript).
// Zweck: Gegenprobe für Startzeit und Bildrate auf echten Geräten. Gleiche Phasen, gleiches Berichtsformat. MPL-2.0
const COLS = 7, ROWS = 6, SIGNAL = '#C2410C', BLUE = '#1D4E89';
const cv = document.getElementById('brett');
const ctx = cv.getContext('2d');
const cells = Array.from({ length: COLS }, () => Array(ROWS).fill(null));
const drops = [];
let red = true, cell = 0, dpr = 1;

function size() {
  dpr = window.devicePixelRatio || 1;
  const w = Math.min(cv.parentElement.clientWidth, 640);
  cell = w / COLS;
  cv.style.width = w + 'px'; cv.style.height = cell * ROWS + 'px';
  cv.width = Math.round(w * dpr); cv.height = Math.round(cell * ROWS * dpr);
}
const bounce = (t) => { // wie Curves.bounceOut
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
function drop(c) {
  const row = cells[c].indexOf(null);
  if (row < 0) return;
  const color = red ? SIGNAL : BLUE; red = !red;
  cells[c][row] = color;
  drops.push({ c, row, color, t0: performance.now(), dur: 220 + (ROWS - row) * 30 });
}
const clear = () => cells.forEach((c) => c.fill(null));
function frame(now) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#E4DED3';
  ctx.beginPath(); ctx.roundRect(0, 0, cell * COLS, cell * ROWS, 14); ctx.fill();
  const r = cell / 2 - 6;
  for (let i = drops.length - 1; i >= 0; i--) if (now - drops[i].t0 >= drops[i].dur) drops.splice(i, 1);
  for (let c = 0; c < COLS; c++) for (let y = 0; y < ROWS; y++) {
    const falling = drops.some((d) => d.c === c && d.row === y);
    ctx.fillStyle = falling || !cells[c][y] ? '#F4F2EE' : cells[c][y];
    ctx.beginPath(); ctx.arc(c * cell + cell / 2, (ROWS - 1 - y) * cell + cell / 2, r, 0, 7); ctx.fill();
  }
  for (const d of drops) {
    const t = bounce(Math.min(1, (now - d.t0) / d.dur));
    const top = (ROWS - 1 - d.row) * cell * t - cell * (1 - t);
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.arc(d.c * cell + cell / 2, top + cell / 2, r, 0, 7); ctx.fill();
  }
  rec(now);
  requestAnimationFrame(frame);
}

let gaps = [], last = null, first = null;
function rec(now) { if (first === null) first = performance.now(); if (last !== null) gaps.push(now - last); last = now; }
const mark = () => { gaps = []; last = null; };
function summary() {
  const s = [...gaps].sort((a, b) => a - b);
  if (!s.length) return { bilder: 0 };
  const q = (p) => s[Math.round((s.length - 1) * p)];
  const med = q(0.5), avg = s.reduce((a, b) => a + b) / s.length;
  return { bilder: s.length, proSekunde: Math.round(1000 / avg), medianMs: +med.toFixed(1), p95Ms: +q(0.95).toFixed(1),
    p99Ms: +q(0.99).toFixed(1), ueber2Bilder: s.filter((g) => g > med * 2.5).length, ueber100ms: s.filter((g) => g > 100).length };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function test() {
  const btn = document.getElementById('start');
  btn.disabled = true; btn.textContent = 'Messe … (20 s)';
  const phasen = {};
  await wait(500); mark(); await wait(3000); phasen.ruhe = summary();
  for (const [name, every] of [['einzeln', 400], ['dicht', 60]]) {
    mark();
    const end = performance.now() + 8000;
    while (performance.now() < end) {
      if (cells.every((c) => c.every((x) => x))) clear();
      drop(Math.floor(Math.random() * COLS));
      await wait(every);
    }
    await wait(400);
    phasen[name] = summary();
  }
  const nav = performance.getEntriesByType('navigation')[0];
  const r = { probe: 'brett-js-v1', zeit: new Date().toISOString(), startBisErstesBildMs: Math.round(first),
    speicherNeu: nav ? nav.transferSize > 0 : null, browser: navigator.userAgent,
    bildschirm: `${innerWidth}x${innerHeight} @${devicePixelRatio}`, phasen };
  window.fasanBericht = JSON.stringify(r, null, 1);
  document.getElementById('bericht').textContent = window.fasanBericht;
  document.getElementById('kopieren').hidden = false;
  btn.disabled = false; btn.textContent = 'Leistungstest starten';
  clear();
}
size(); addEventListener('resize', size);
cv.addEventListener('pointerup', (e) => drop(Math.min(COLS - 1, Math.floor(e.offsetX / cell))));
document.getElementById('start').onclick = test;
document.getElementById('kopieren').onclick = () => navigator.clipboard.writeText(window.fasanBericht);
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).get('auto') === '1') test();
