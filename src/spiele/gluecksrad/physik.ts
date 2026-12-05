// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad-Physik (rein, ohne Oberfläche, voll testbar).
//
// Modell wie beim echten Rad: Stifte am Rand drücken die Zunge („Klöppel“) gegen eine Rückstellfeder zur Seite. Jeder Stift gibt dabei
// Schwung ab (Stoß auf die Zunge, gespannte Feder, die danach ungenutzt zurückschnappt). Ist das Rad schnell, hört man ein dichtes
// Rattern; wird es langsam, reicht der Schwung manchmal gerade noch über den Stift – oder die Feder drückt das Rad ein Stück zurück
// und es bleibt vor dem Stift stehen. Beides folgt aus der Rechnung, nichts ist aufgesetzt.
//
// Das Ergebnis steht vorher fest (Krypto-Zufall): `bahnZu` sucht die Anfangsgeschwindigkeit, bei der das Rad im Zielfeld ausrollt, und
// gibt die fertige Bahn zurück. Die Oberfläche spielt sie nur ab (Compositor); Klang und Haptik richten sich nach der Geschwindigkeit
// beim jeweiligen Anschlag. Zahlen und Rechenweg stehen in docs/recherche (Abschnitt Glücksrad).

export const SCHRITT = 1 / 960; // Sekunden je Rechenschritt
export const TAKT = 240; // gespeicherte Stützstellen je Sekunde (Abspielen läuft linear dazwischen)
const FEDER = 100; // Rückstellung der Zunge je Grad Auslenkung (in Grad/s² je Grad, Masse des Rades = 1)
const VORSPANNUNG = 1.4; // Grad: die Feder drückt schon in Ruhe, darum bleibt das Rad nie auf einem Stift stehen
const AUSLENKUNG_MAX = 5.5; // Grad Radweg, bis der Stift an der Zunge vorbei ist
const STOSS = 0.025; // Massenverhältnis Zunge/Rad: so viel Schwung nimmt jeder Aufprall
const ZAEHIGKEIT = 0.12; // 1/s: Luft und Lager (bremst schnelle Drehung stärker)
const TROCKEN = 9; // Grad/s²: trockene Reibung (bringt das Rad zuletzt zum Stehen)
const ZUNGE_FREI = 36000; // Eigenfrequenz² der freien Zunge (Zurückschnappen, ca. 30 Hz)
const ZUNGE_DAEMPF = 110;
const MAX_ZEIT = 16; // Sekunden

export interface Anschlag { t: number; /** Radgeschwindigkeit beim Anschlag in Grad/s (mit Vorzeichen). */ v: number; art: 'stift' | 'schnapp' }
export interface Bahn {
  /** Radwinkel je Stützstelle (Grad, im Uhrzeigersinn positiv). */ winkel: Float32Array;
  /** Zungenausschlag je Stützstelle (Grad Radweg). */ zunge: Float32Array;
  anschlaege: Anschlag[]; dauer: number; ende: number; feld: number; omega0: number;
  /** Hat das Rad am Ende ein Stück zurückgedreht? */ zurueck: boolean;
}

/** Feld unter dem Zeiger bei Radwinkel `winkel` (Zeiger oben, Felder im Uhrzeigersinn nummeriert). */
export const feldVon = (winkel: number, felder: number): number => {
  const seg = 360 / felder;
  return Math.floor(((((-winkel) % 360) + 360) % 360) / seg) % felder;
};

/** Rechnet eine Bahn für Startwinkel `start` (Grad) und Anfangsgeschwindigkeit `omega0` (Grad/s). */
export function simuliere(felder: number, start: number, omega0: number): Bahn {
  const seg = 360 / felder, schritte = Math.floor(MAX_ZEIT / SCHRITT), proTakt = Math.round(1 / (SCHRITT * TAKT));
  const winkel: number[] = [], zunge: number[] = [], anschlaege: Anschlag[] = [];
  let a = start, w = omega0, p = 0, pv = 0, kontakt = false, ruhe = 0, i = 0, zurueck = false;
  for (; i < schritte; i++) {
    const t = i * SCHRITT;
    const r = ((a % seg) + seg) % seg; // Lage des nächsten Stiftes zur Zunge (0 = Zunge)
    // Kontakt: Stift im Bereich der Zunge, hinter ihrer Spitze und im Anlauf (steht das Rad in Ruhe, liegt kein Stift auf)
    if (!kontakt && r <= AUSLENKUNG_MAX && r >= p && (w > 0 || p > 0.02)) {
      kontakt = true;
      if (w > 0) { anschlaege.push({ t, v: w, art: 'stift' }); w /= 1 + STOSS; }
    } else if (kontakt && r > seg / 2) { kontakt = false; p = 0; pv = 0; } // rückwärts vom Stift abgerutscht (Rad hat sich zurückgedreht)
    else if (kontakt && r > AUSLENKUNG_MAX) { kontakt = false; p = AUSLENKUNG_MAX; pv = w; } // Stift vorbei: Zunge schnappt zurück
    let alpha = -ZAEHIGKEIT * w;
    if (kontakt) { p = r; pv = w; alpha -= FEDER * (p + VORSPANNUNG); }
    else {
      // freie Zunge: Feder, Dämpfung, Anschlag bei 0 (dort prallt sie kurz ab und gibt das „Klack“ des Zurückschnappens)
      const pa = -ZUNGE_FREI * p - ZUNGE_DAEMPF * pv;
      pv += pa * SCHRITT; p += pv * SCHRITT;
      if (p > AUSLENKUNG_MAX * 1.2) { p = AUSLENKUNG_MAX * 1.2; if (pv > 0) pv = 0; }
      if (p < 0) { if (pv < -60) anschlaege.push({ t, v: pv, art: 'schnapp' }); p = 0; pv = pv < 0 ? -pv * 0.3 : 0; }
    }
    if (w !== 0) {
      const wNeu = w + alpha * SCHRITT, reibung = TROCKEN * SCHRITT * Math.sign(w);
      if (Math.abs(w) <= Math.abs(reibung) && !kontakt) w = 0;
      else if (Math.sign(w - reibung) !== Math.sign(w) && !kontakt) w = 0; // Reibung kehrt nie die Richtung um
      else w = wNeu - reibung;
    } else if (kontakt) w += alpha * SCHRITT; // vom Stift zurückgedrückt
    if (w < 0 && !zurueck && i > 0) zurueck = true;
    a += w * SCHRITT;
    if (i % proTakt === 0) { winkel.push(a); zunge.push(p); }
    if (w === 0 && !kontakt && p < 0.02 && Math.abs(pv) < 0.5) { if (++ruhe > 240) break; } else ruhe = 0;
  }
  return { winkel: Float32Array.from(winkel), zunge: Float32Array.from(zunge), anschlaege, dauer: i * SCHRITT, ende: a, feld: feldVon(a, felder), omega0, zurueck };
}

/**
 * Sucht die Bahn, die im Feld `ziel` ausrollt. Beginnt bei der Geschwindigkeit der Wischgeste und weicht Schritt für Schritt aus,
 * so bleibt der Schwung spürbar, das Ergebnis aber gesetzt. Gibt nie eine falsche Bahn zurück (sonst Ausnahme).
 */
export function bahnZu(felder: number, ziel: number, start: number, wunsch: number): Bahn {
  const unten = 520, oben = 1500, mitte = Math.min(oben, Math.max(unten, wunsch));
  for (let n = 0; n < 6000; n++) {
    for (const vorz of n === 0 ? [1] : [1, -1]) {
      const o = mitte * (1 + vorz * n * 0.0012);
      if (o < unten * 0.8 || o > oben * 1.25) continue;
      const b = simuliere(felder, start, o);
      if (b.feld === ziel && b.dauer < MAX_ZEIT - 1) return b;
    }
  }
  throw new Error('Keine Bahn zum Zielfeld gefunden');
}

let arbeiter: Worker | null | undefined;
let zaehler = 0;
/** Wie `bahnZu`, aber in einem Worker (kein ausgelassenes Bild beim Anstoßen); ohne Worker rechnet es direkt. */
export function bahnAsync(felder: number, ziel: number, start: number, wunsch: number): Promise<Bahn> {
  if (arbeiter === undefined) {
    try { arbeiter = new Worker(new URL('./physik.worker.ts', import.meta.url), { type: 'module' }); } catch { arbeiter = null; }
  }
  const w = arbeiter;
  if (!w) return Promise.resolve(bahnZu(felder, ziel, start, wunsch));
  const id = ++zaehler;
  return new Promise((ok) => {
    const fertig = (e: MessageEvent<{ id: number; bahn: Bahn }>) => { if (e.data.id !== id) return; w.removeEventListener('message', fertig); ok(e.data.bahn); };
    w.addEventListener('message', fertig);
    w.addEventListener('error', () => { arbeiter = null; ok(bahnZu(felder, ziel, start, wunsch)); }, { once: true });
    w.postMessage({ id, felder, ziel, start, wunsch });
  });
}
