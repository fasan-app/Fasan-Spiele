// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest';
import { freiraum, GEO, zungenPunkt, zielBahn, klemme, OMEGA_MAX, OMEGA_MIN, RAUSCHEN, simuliere, zapfenJe } from '../src/ui/rad/physik';

/** Kleinster Abstand Zapfenrand–Zunge über die ganze Bahn (negativ: Zapfen steckt in der Zunge). */
function eindringen(felder: number, b: ReturnType<typeof simuliere>) {
  const je = zapfenJe(felder), ab = 360 / felder / je, n = felder * je; let min = Infinity;
  for (let j = 0; j < b.winkel.length; j++) for (let i = 0; i < n; i++) {
    const phi = (i * ab + b.winkel[j]!) * Math.PI / 180, c = Math.cos(phi);
    if (c < 0.97) continue;
    const f = freiraum(b.zunge[j]!, GEO.ZAPFEN_KREIS * Math.sin(phi), -GEO.ZAPFEN_KREIS * c);
    min = Math.min(min, f.frei - (i % je === 0 ? GEO.ZAPFEN_GROSS : GEO.ZAPFEN_KLEIN));
  }
  return min;
}

describe('Glücksrad-Physik', () => {
  it('rollt aus und bleibt stehen, mit vielen Anschlägen', () => {
    const b = simuliere(9, 0, 900);
    console.log('dauer', b.dauer.toFixed(1), 'anschlaege', b.anschlaege.length, 'ende', b.ende.toFixed(1), 'feld', b.feld);
    expect(b.dauer).toBeGreaterThan(3);
    expect(b.dauer).toBeLessThan(20);
    expect(b.anschlaege.length).toBeGreaterThan(15);
  });
  it('der Schwung entscheidet: stärkerer Schwung dreht deutlich weiter, jedes Feld kommt vor', () => {
    const weit = (o: number) => Math.abs(simuliere(24, 0, o).ende);
    expect(weit(OMEGA_MIN)).toBeGreaterThan(360 * 2);
    expect(weit(1400)).toBeGreaterThan(weit(700) * 1.3);
    expect(weit(OMEGA_MAX)).toBeGreaterThan(weit(1400) * 1.2);
    const felder = new Set<number>();
    for (let o = 600; o < 2400; o += 7) felder.add(simuliere(24, 0, o).feld);
    expect(felder.size).toBe(24);
  }, 120_000);
  it('Rauschen von ±6 % macht das Feld bei normalem Schwung unvorhersagbar (mehr als ein Viertel der Felder)', () => {
    const felder = new Set<number>();
    for (let u = 0; u < 1; u += 0.02) felder.add(simuliere(24, 0, 1200 * (1 + (u - 0.5) * RAUSCHEN)).feld);
    expect(felder.size).toBeGreaterThan(6);
  }, 60_000);
  it('klemmt Gesten auf den zulässigen Bereich', () => {
    expect(klemme(50)).toBe(OMEGA_MIN);
    expect(klemme(99999)).toBe(OMEGA_MAX);
    expect(klemme(1234)).toBe(1234);
  });
  it('die Zunge schnalzt je Zapfen genau einmal ab und schwingt danach auf beide Seiten', () => {
    const b = simuliere(24, 0, 900);
    expect(b.anschlaege.filter((a) => a.art === 'schnapp').length).toBeGreaterThan(40); // drei Zapfen je Feld
    expect(Math.min(...b.zunge)).toBeLessThan(-0.2);
    expect(Math.max(...b.zunge)).toBeGreaterThan(3);
    console.log('zunge max', Math.max(...b.zunge).toFixed(2), 'min', Math.min(...b.zunge).toFixed(2));
  });
  it('Zunge bleibt im Rahmen, Bahn endet in Ruhe, Auslauf wird langsamer', () => {
    const b = simuliere(12, 5, 1000), st = b.anschlaege.filter((a) => a.art === 'stift').map((a) => a.v);
    expect(Math.max(...b.zunge)).toBeLessThanOrEqual(9); // Halterplatte
    expect(st.at(-1)!).toBeLessThan(st[0]! / 2);
    expect(Math.abs(b.winkel.at(-1)! - b.winkel.at(-20)!)).toBeLessThan(0.5);
  });
  it('jeder zulässige Schwung macht mindestens zwei volle Umdrehungen (Original: mindestens eine)', () => {
    for (const start of [0, 17.3, 123.4, 311]) for (const omega of [OMEGA_MIN, 900, 1800, OMEGA_MAX]) {
      const b = simuliere(24, start, omega);
      expect(Math.abs(b.ende - start), `${start}/${omega}`).toBeGreaterThanOrEqual(720);
      expect(b.dauer, `${start}/${omega}`).toBeLessThan(15);
    }
  }, 60_000);
  it('kein Zapfen dringt je in die Zunge ein (auch bei Höchstschwung)', () => {
    for (const o of [OMEGA_MIN, 1300, OMEGA_MAX]) expect(eindringen(24, simuliere(24, 7, o)), String(o)).toBeGreaterThan(-0.05);
  }, 60_000);
  it('vorwärts und rückwärts verhält sich die Zunge spiegelgleich', () => {
    const v = simuliere(24, 2.5, 1100), r = simuliere(24, -2.5, -1100);
    expect(r.ende).toBeCloseTo(-v.ende, 2);
    expect(r.zunge.length).toBe(v.zunge.length);
    for (let j = 0; j < Math.min(v.zunge.length, r.zunge.length); j += 97) expect(r.zunge[j]!).toBeCloseTo(-v.zunge[j]!, 2);
  }, 60_000);
  it('Zielbahn endet immer auf dem vorgegebenen Feld, Schwung bleibt nah am Wisch (Zufallsrad)', () => {
    for (const felder of [2, 3, 7, 12]) for (let k = 0; k < 12; k++) {
      const ziel = k % felder, om = 500 + ((k * 397) % 2400), b = zielBahn(felder, (k * 37) % 360, om, ziel, (k % 5) / 5);
      expect(b.feld, `${felder}/${ziel}`).toBe(ziel);
      expect(Math.abs(b.omega0 / klemme(om) - 1)).toBeLessThan(0.5);
    }
  }, 120_000);
  it('gezählt wird das Feld, auf das die Zunge zeigt – auch wenn sie gebogen am Grenzzapfen steht (Nutzer 21.12.)', () => {
    // unabhängig geprüft: Steht ein Grenzzapfen unter der Zunge, entscheidet, auf welcher Seite des Zapfens die Spitze liegt
    const F = 24, seg = 360 / F; let amZapfen = 0, x = 7;
    const r = () => (x = (x * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1500; i++) {
      const b = simuliere(F, r() * 360, OMEGA_MIN + r() * (OMEGA_MAX - OMEGA_MIN)), n = b.winkel.length;
      const a = b.winkel[n - 1]!, [sx] = zungenPunkt(b.zunge[n - 1]!, 1);
      const k = Math.round(((-a % 360) + 360) % 360 / seg), bildschirm = (k * seg + a) * Math.PI / 180;
      const zx = GEO.ZAPFEN_KREIS * Math.sin(bildschirm);
      if (Math.abs(zx) < 6) { // Grenzzapfen k liegt unter der Zunge
        amZapfen++;
        expect(b.feld).toBe(((sx > zx ? k : k - 1) % F + F) % F);
      }
    }
    expect(amZapfen).toBeGreaterThan(150);
  });
  it('ist deterministisch', () => {
    expect(simuliere(9, 3, 880).ende).toBe(simuliere(9, 3, 880).ende);
  });
});
