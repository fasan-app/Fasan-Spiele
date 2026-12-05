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

/** Zapfen je Feld (an den Grenzen und dazwischen, wie am echten Rad). */
export const ZAPFEN = 3;
export const SCHRITT = 1 / 960; // Sekunden je Rechenschritt
export const TAKT = 240; // gespeicherte Stützstellen je Sekunde (Abspielen läuft linear dazwischen)
const FEDER = 2.2; // Rückstellung der Zunge je Grad Auslenkung (in Grad/s² je Grad, Masse des Rades = 1): sehr leicht wie beim echten Rad
const VORSPANNUNG = 0.6; // Grad: Grundspannung der Feder; sie ist schwächer als die Reibung, das Rad bleibt also mit gebogener Zunge am Stift stehen
const AUSLENKUNG_MAX = 5.5; // Grad Radweg, bis der Stift an der Zunge vorbei ist (bei kleinem Zapfenabstand kleiner)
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
  /** Ausschlag der Zunge am Ende (> 0: Rad steht mit gebogener Zunge an einem Zapfen). */ zungeEnde: number;
}

/** Feld unter dem Zeiger bei Radwinkel `winkel` (Zeiger oben, Felder im Uhrzeigersinn nummeriert). */
export const feldVon = (winkel: number, felder: number): number => {
  const seg = 360 / felder;
  return Math.floor(((((-winkel) % 360) + 360) % 360) / seg) % felder;
};

/**
 * Rechnet eine Bahn für Startwinkel `start` (Grad) und Anfangsgeschwindigkeit `omega0` (Grad/s).
 * `zungeStart`: Ausschlag der Zunge zu Beginn (blieb das Rad zuvor mit gebogener Zunge stehen, liegt ein Zapfen an ihr).
 */
export function simuliere(felder: number, start: number, omega0: number, zungeStart = 0): Bahn {
  const abstand = 360 / felder / ZAPFEN, max = Math.min(AUSLENKUNG_MAX, abstand * 0.42);
  const schritte = Math.floor(MAX_ZEIT / SCHRITT), proTakt = Math.round(1 / (SCHRITT * TAKT));
  const winkel: number[] = [], zunge: number[] = [], anschlaege: Anschlag[] = [];
  let a = start, w = omega0, p = zungeStart, pv = 0, kontakt = zungeStart > 0.02, ruhe = 0, i = 0, zurueck = false;
  for (; i < schritte; i++) {
    const t = i * SCHRITT;
    const r = ((a % abstand) + abstand) % abstand; // Lage des nächsten Zapfens zur Zunge (0 = Zunge)
    // Kontakt: Zapfen im Bereich der Zunge, hinter ihrer Spitze und im Anlauf
    if (!kontakt && r <= max && r >= p && (w > 0 || p > 0.02)) {
      kontakt = true;
      if (w > 0) { anschlaege.push({ t, v: w, art: 'stift' }); w /= 1 + STOSS; }
    } else if (kontakt && r > abstand / 2) { kontakt = false; p = 0; pv = 0; } // rückwärts abgerutscht (Rad hat sich zurückgedreht)
    else if (kontakt && r > max) { kontakt = false; p = max; pv = w; } // Zapfen vorbei: Zunge schnappt zurück
    let kraft = 0;
    if (kontakt) { p = r; pv = w; kraft = -FEDER * (p + VORSPANNUNG); }
    else {
      // freie Zunge: Feder, Dämpfung, Anschlag bei 0 (dort prallt sie kurz ab und gibt das „Klack“ des Zurückschnappens)
      const pa = -ZUNGE_FREI * p - ZUNGE_DAEMPF * pv;
      pv += pa * SCHRITT; p += pv * SCHRITT;
      if (p > max * 1.2) { p = max * 1.2; if (pv > 0) pv = 0; }
      if (p < 0) { if (pv < -60) anschlaege.push({ t, v: pv, art: 'schnapp' }); p = 0; pv = pv < 0 ? -pv * 0.3 : 0; }
    }
    // Rad: Feder der Zunge, Zähigkeit, trockene Reibung. Ist die Reibung stärker als die Feder, bleibt das Rad mit gebogener Zunge stehen.
    let acc = kraft - ZAEHIGKEIT * w;
    if (w === 0) {
      if (Math.abs(acc) <= TROCKEN) acc = 0; else acc -= TROCKEN * Math.sign(acc);
      w += acc * SCHRITT;
    } else {
      const wn = w + acc * SCHRITT, dw = TROCKEN * SCHRITT * Math.sign(w);
      w = Math.sign(wn - dw) !== Math.sign(w) ? 0 : wn - dw;
    }
    if (w < 0 && !zurueck) zurueck = true;
    a += w * SCHRITT;
    if (i % proTakt === 0) { winkel.push(a); zunge.push(p); }
    if (w === 0 && Math.abs(pv) < 0.5 && (kontakt || p < 0.02)) { if (++ruhe > 240) break; } else ruhe = 0;
  }
  return { winkel: Float32Array.from(winkel), zunge: Float32Array.from(zunge), anschlaege, dauer: i * SCHRITT, ende: a, feld: feldVon(a, felder), omega0, zurueck, zungeEnde: p };
}

/**
 * Sucht die Bahn, die im Feld `ziel` ausrollt. Beginnt bei der Geschwindigkeit der Wischgeste und weicht Schritt für Schritt aus,
 * so bleibt der Schwung spürbar, das Ergebnis aber gesetzt. Gibt nie eine falsche Bahn zurück (sonst Ausnahme).
 */
export function bahnZu(felder: number, ziel: number, start: number, wunsch: number, zungeStart = 0): Bahn {
  const unten = 520, oben = 1500, mitte = Math.min(oben, Math.max(unten, wunsch));
  for (let n = 0; n < 6000; n++) {
    for (const vorz of n === 0 ? [1] : [1, -1]) {
      const o = mitte * (1 + vorz * n * 0.0012);
      if (o < unten * 0.8 || o > oben * 1.25) continue;
      const b = simuliere(felder, start, o, zungeStart);
      if (b.feld === ziel && b.dauer < MAX_ZEIT - 1) return b;
    }
  }
  throw new Error('Keine Bahn zum Zielfeld gefunden');
}

let arbeiter: Worker | null | undefined;
let zaehler = 0;
/** Wie `bahnZu`, aber in einem Worker (kein ausgelassenes Bild beim Anstoßen); ohne Worker rechnet es direkt. */
export function bahnAsync(felder: number, ziel: number, start: number, wunsch: number, zungeStart = 0): Promise<Bahn> {
  if (arbeiter === undefined) {
    try { arbeiter = new Worker(new URL('./physik.worker.ts', import.meta.url), { type: 'module' }); } catch { arbeiter = null; }
  }
  const w = arbeiter;
  if (!w) return Promise.resolve(bahnZu(felder, ziel, start, wunsch, zungeStart));
  const id = ++zaehler;
  return new Promise((ok) => {
    const fertig = (e: MessageEvent<{ id: number; bahn: Bahn }>) => { if (e.data.id !== id) return; w.removeEventListener('message', fertig); ok(e.data.bahn); };
    w.addEventListener('message', fertig);
    w.addEventListener('error', () => { arbeiter = null; ok(bahnZu(felder, ziel, start, wunsch, zungeStart)); }, { once: true });
    w.postMessage({ id, felder, ziel, start, wunsch, zungeStart });
  });
}
