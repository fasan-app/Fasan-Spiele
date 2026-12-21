// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bahn eines geworfenen Würfels (rein, ohne Oberfläche, getestet). Die Augenzahl steht vorher fest (Krypto-Zufall des
// Spiels); die Bahn wird rückwärts von der Endlage aus gebaut, damit der Würfel sicher auf dieser Zahl liegen bleibt und trotzdem
// wie ein echter Wurf aussieht: Flug mit Drehung, Aufschläge mit abnehmender Höhe (Rückprall 0,42), dabei wechselt die Drehachse,
// zum Schluss kippt er ein- oder zweimal über die Kante und bleibt liegen. Koordinaten wie CSS: x rechts, y unten, z zum Betrachter
// (oben); Längen in Pixeln. Ergebnis: Stützstellen mit 4×4-Matrix (matrix3d) und Höhe, dazu die Zeitpunkte der Aufschläge. MPL-2.0

export type M3 = [number, number, number, number, number, number, number, number, number]; // zeilenweise
export interface WurfBild { t: number; x: number; y: number; h: number; m: M3 }
export interface Aufschlag { t: number; staerke: number; art: 'boden' | 'kante' }
export interface WurfBahn { bilder: WurfBild[]; aufschlaege: Aufschlag[]; dauer: number }

const mal = (a: M3, b: M3): M3 => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];
/** Drehung um die Einheitsachse (x, y, z) um w (Bogenmaß), Rodrigues */
export function dreh(x: number, y: number, z: number, w: number): M3 {
  const c = Math.cos(w), s = Math.sin(w), v = 1 - c;
  return [c + x * x * v, x * y * v - z * s, x * z * v + y * s, y * x * v + z * s, c + y * y * v, y * z * v - x * s, z * x * v - y * s, z * y * v + x * s, c + z * z * v];
}
const EINS: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const transponiert = (a: M3): M3 => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
/** Flächennormalen im Würfel (gegenüber ergibt 7): 1 +z, 6 −z, 2 +y, 5 −y, 3 +x, 4 −x */
export const NORMALE: Record<number, [number, number, number]> = { 1: [0, 0, 1], 6: [0, 0, -1], 2: [0, 1, 0], 5: [0, -1, 0], 3: [1, 0, 0], 4: [-1, 0, 0] };
/** Drehung, die Fläche `a` nach oben (+z) bringt */
const OBEN: Record<number, M3> = { 1: EINS, 6: dreh(1, 0, 0, Math.PI), 2: dreh(1, 0, 0, Math.PI / 2), 5: dreh(1, 0, 0, -Math.PI / 2), 3: dreh(0, 1, 0, -Math.PI / 2), 4: dreh(0, 1, 0, Math.PI / 2) };
/** Welche Fläche zeigt nach oben? */
export function obenAuf(m: M3): number {
  let best = 1, max = -2;
  for (const [a, n] of Object.entries(NORMALE)) { const z = m[6] * n[0] + m[7] * n[1] + m[8] * n[2]; if (z > max) { max = z; best = Number(a); } }
  return best;
}

/**
 * Bahn für einen Wurf mit Ergebnis `augen`, Kantenlänge `s`, von (x0, y0) Richtung Ruhelage etwa (x1, y1). `zufall` liefert Werte in
 * [0, 1) (nur für die Optik). `takt`: Stützstellen je Sekunde.
 */
export interface WurfStart {
  /** Lage in der Hand (Drehung) beim Loslassen: die Bahn beginnt genau so, ohne Sprung */
  m?: M3;
  /** Höhe in der Hand (Pixel) */
  h?: number;
  /** Wie kräftig nach oben geworfen (0 = fallen lassen, 1 = normaler Wurf) */
  hub?: number;
}
export function wurfBahn(augen: number, s: number, x0: number, y0: number, x1: number, y1: number, zufall: () => number = Math.random, takt = 60, hand: WurfStart = {}): WurfBahn {
  const G = 2600, E = 0.42, REIB = 0.62; // Fallbeschleunigung px/s², Rückprall, verbleibende Bodengeschwindigkeit je Aufschlag
  const rollen = 1 + (zufall() < 0.55 ? 1 : 0);
  // Richtung und Strecke: Flug und Sprünge nehmen den Weg bis vor die Ruhelage, die Kippbewegungen den Rest
  let dx = x1 - x0, dy = y1 - y0;
  const weg = Math.hypot(dx, dy) || 1; dx /= weg; dy /= weg;
  const luft = Math.max(s, weg - rollen * s);
  // Höhen: Abwurf aus der Hand, danach drei Sprünge
  const h0 = hand.h ?? 2.2 * s, vz0 = (hand.hub ?? 1) * 0.9 * Math.sqrt(2 * G * s);
  const huepfer: { T: number; vz: number; h0: number }[] = [];
  { const T = (vz0 + Math.sqrt(vz0 * vz0 + 2 * G * h0)) / G; huepfer.push({ T, vz: vz0, h0 }); }
  let vAuf = Math.sqrt(vz0 * vz0 + 2 * G * h0);
  for (let i = 0; i < 3; i++) { const vz = vAuf * E; huepfer.push({ T: (2 * vz) / G, vz, h0: 0 }); vAuf = vz; }
  // Bodengeschwindigkeit so, dass die Strecke `luft` genau aufgeht (je Aufschlag Faktor REIB)
  let summe = 0, f = 1; for (const h of huepfer) { summe += h.T * f; f *= REIB; }
  const v0 = luft / summe;
  // Drehungen je Abschnitt (rückwärts von der Endlage gebaut): Achse, Winkel
  const rollDauer = 0.16;
  const kippAchse: [number, number, number] = [-dy, dx, 0]; // z × d: oben kippt in Laufrichtung
  const flugAchse = () => { const a = zufall() * Math.PI * 2, b = (zufall() - 0.5) * 1.4; const v: [number, number, number] = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; return v; };
  const winkel = [2.6 + zufall() * 1.2, 1.2 + zufall() * 0.6, 0.5 + zufall() * 0.3, 0.15 + zufall() * 0.15].map((u, i) => u * Math.PI * (i === 0 ? 0.35 + 0.65 * Math.min(1, hand.hub ?? 1) : 1)); // sanft geworfen dreht er weniger
  const achsen = huepfer.map(() => flugAchse());
  const gier = dreh(0, 0, 1, zufall() * Math.PI * 2);
  const ende = mal(gier, OBEN[augen]!);
  // Lage am Beginn jedes Abschnitts, rückwärts: Kippen, dann Sprünge
  const rollStart: M3[] = []; let o = ende;
  for (let r = rollen - 1; r >= 0; r--) { o = mal(dreh(kippAchse[0], kippAchse[1], kippAchse[2], -Math.PI / 2), o); rollStart[r] = o; }
  const hopStart: M3[] = [];
  for (let k = huepfer.length - 1; k >= 0; k--) { const a = achsen[k]!; o = mal(dreh(a[0], a[1], a[2], -winkel[k]!), o); hopStart[k] = o; }

  // Abschnitte vorwärts ablaufen und abtasten
  const bilder: WurfBild[] = [], aufschlaege: Aufschlag[] = [];
  const abschnitte: { dauer: number; bild: (u: number) => Omit<WurfBild, 't'> }[] = [];
  let x = x0, y = y0, v = v0;
  // Lage aus der Hand: Unterschied zur rückwärts gebauten Startlage wird über die ganze Flugzeit gleichmäßig abgebaut (stetig, kein Sprung)
  let korr: { ax: [number, number, number]; w: number } | null = null;
  if (hand.m) {
    const r = mal(hand.m, transponiert(hopStart[0]!)), w = Math.acos(Math.max(-1, Math.min(1, (r[0] + r[4] + r[8] - 1) / 2)));
    if (w > 1e-6) {
      const sw = 2 * Math.sin(w);
      let ax: [number, number, number] = [(r[7] - r[5]) / sw, (r[2] - r[6]) / sw, (r[3] - r[1]) / sw];
      if (Math.abs(sw) < 1e-4) { // 180°: Achse aus der Diagonale
        const xx = Math.sqrt(Math.max(0, (r[0] + 1) / 2)), yy = Math.sqrt(Math.max(0, (r[4] + 1) / 2)), zz = Math.sqrt(Math.max(0, (r[8] + 1) / 2));
        ax = [xx, r[1] >= 0 ? yy : -yy, r[2] >= 0 ? zz : -zz];
      }
      const l = Math.hypot(...ax) || 1; korr = { ax: [ax[0] / l, ax[1] / l, ax[2] / l], w };
    }
  }
  const flug = huepfer.reduce((x, h) => x + h.T, 0);
  let bisher = 0;
  huepfer.forEach((hp, k) => {
    const sx = x, sy = y, vv = v, a = achsen[k]!, m0 = hopStart[k]!, phi = winkel[k]!, t0 = bisher;
    abschnitte.push({ dauer: hp.T, bild: (u) => {
      const t = u * hp.T, m = mal(dreh(a[0], a[1], a[2], phi * u), m0), rest = 1 - (t0 + t) / flug;
      return { x: sx + dx * vv * t, y: sy + dy * vv * t, h: Math.max(0, hp.h0 + hp.vz * t - (G * t * t) / 2), m: korr ? mal(dreh(korr.ax[0], korr.ax[1], korr.ax[2], korr.w * rest), m) : m };
    } });
    bisher += hp.T;
    x += dx * v * hp.T; y += dy * v * hp.T; v *= REIB;
  });
  for (let r = 0; r < rollen; r++) {
    const sx = x, sy = y, m0 = rollStart[r]!;
    abschnitte.push({ dauer: rollDauer * (1 + r * 0.35), bild: (u) => {
      const e = r === rollen - 1 ? 1 - (1 - u) ** 2 : u, p = (Math.PI / 2) * e; // letztes Kippen läuft aus
      const vor = (s / 2) * (1 - Math.SQRT2 * Math.cos(Math.PI / 4 + p)), hoch = (s / 2) * (Math.SQRT2 * Math.sin(Math.PI / 4 + p) - 1);
      return { x: sx + dx * vor, y: sy + dy * vor, h: hoch, m: mal(dreh(kippAchse[0], kippAchse[1], kippAchse[2], p), m0) };
    } });
    x += dx * s; y += dy * s;
  }
  let t0 = 0;
  abschnitte.forEach((ab, i) => {
    const n = Math.max(2, Math.ceil(ab.dauer * takt));
    for (let j = i ? 1 : 0; j <= n; j++) bilder.push({ t: t0 + (ab.dauer * j) / n, ...ab.bild(j / n) });
    t0 += ab.dauer;
    if (i < huepfer.length) { const hp = huepfer[i]!, vz = Math.sqrt(hp.vz * hp.vz + 2 * G * hp.h0); aufschlaege.push({ t: t0, staerke: Math.min(1, vz / 900), art: 'boden' }); }
    else aufschlaege.push({ t: t0, staerke: i === abschnitte.length - 1 ? 0.35 : 0.25, art: 'kante' });
  });
  return { bilder, aufschlaege, dauer: t0 };
}

/** CSS-Transform eines Bildes: Lage (Pixel) und Drehung als eine matrix3d */
export function matrixCss(b: WurfBild, s: number): string {
  const m = b.m, z = b.h + s / 2;
  return `matrix3d(${m[0]},${m[3]},${m[6]},0,${m[1]},${m[4]},${m[7]},0,${m[2]},${m[5]},${m[8]},0,${b.x},${b.y},${z},1)`;
}
