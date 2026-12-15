// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad-Physik (rein, ohne Oberfläche, voll testbar).
//
// Modell wie beim echten Rad: Stifte am Rand drücken die Zunge („Klöppel“) gegen eine Rückstellfeder zur Seite. Jeder Stift gibt dabei
// Schwung ab (Stoß auf die Zunge, gespannte Feder, die danach ungenutzt zurückschnappt). Ist das Rad schnell, hört man ein dichtes
// Rattern; wird es langsam, reicht der Schwung manchmal gerade noch über den Stift – oder die Feder drückt das Rad ein Stück zurück
// und es bleibt vor dem Stift stehen. Beides folgt aus der Rechnung, nichts ist aufgesetzt.
//
// Das Ergebnis folgt aus dem Schwung (Nutzer 15.12.: „die Art des Schwunges ist ausschlaggebend“): `simuliere` rechnet die ganze Bahn
// vorab aus der Startgeschwindigkeit, das Feld ist, wo das Rad ausrollt. Der Zufall steckt im Krypto-Rauschen auf der Geschwindigkeit
// (Ansicht, `RAUSCHEN`); die Geste ist nur die Geste. Die Oberfläche spielt die Bahn ab (Compositor); Klang und Haptik richten sich
// nach der Geschwindigkeit beim jeweiligen Anschlag. Zahlen und Rechenweg stehen in docs/recherche (Abschnitt Glücksrad).

/** Zapfen je Feld (an den Grenzen und dazwischen, wie am echten Rad). */
export const ZAPFEN = 3;
export const SCHRITT = 1 / 960; // Sekunden je Rechenschritt
export const TAKT = 240; // gespeicherte Stützstellen je Sekunde (Abspielen läuft linear dazwischen)
const FEDER = 2.2; // Rückstellung der Zunge je Grad Auslenkung (in Grad/s² je Grad, Masse des Rades = 1): sehr leicht wie beim echten Rad
const VORSPANNUNG = 0.6; // Grad: Grundspannung der Feder; sie ist schwächer als die Reibung, das Rad bleibt also mit gebogener Zunge am Stift stehen
const AUSLENKUNG_MAX = 5.5; // Grad Radweg, bis der Stift an der Zunge vorbei ist (bei kleinem Zapfenabstand kleiner)
const STOSS = 0.004; // Massenverhältnis Zunge/Rad: so viel Schwung nimmt jeder Aufprall (leichte Zunge, schweres Rad: viele Umdrehungen)
const ZAEHIGKEIT = 0.05; // 1/s: Luft und Lager (sehr leicht gelagert: bremst schnelle Drehung nur wenig)
const TROCKEN = 20; // Grad/s²: trockene Reibung (bringt das Rad zuletzt zum Stehen)
const ZUNGE_FREI = 10100; // Eigenfrequenz² der freien Zunge (ca. 16 Hz): so langsam, dass man das Nachschwingen sieht und es bei 60 Bildern/s nicht flimmert
const ZUNGE_DAEMPF = 24; // Dämpfung (Grad/s je Grad/s): etwa 4 sichtbare Schwünge, nach rund 0,3 s Ruhe
const MAX_ZEIT = 16; // Sekunden

export interface Anschlag { t: number; /** Radgeschwindigkeit beim Anschlag in Grad/s (mit Vorzeichen). */ v: number; art: 'stift' | 'schnapp' }
/** Mindest- und Höchstgeschwindigkeit eines Schwungs in Grad/s: darunter dreht das Rad nicht richtig (Original: mindestens eine Umdrehung). */
export const OMEGA_MIN = 400, OMEGA_MAX = 3000;
/** Krypto-Rauschen auf der Geschwindigkeit (Anteil, ± die Hälfte): macht das Feld unvorhersagbar, ohne den Schwung zu entwerten. */
export const RAUSCHEN = 0.12;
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
    else if (kontakt && r > max) { kontakt = false; p = max; pv = w; anschlaege.push({ t, v: w, art: 'schnapp' }); } // Zapfen vorbei: Zunge rutscht ab, schnalzt und schwingt nach (das einzige Geräusch je Zapfen)
    let kraft = 0;
    if (kontakt) { p = r; pv = w; kraft = -FEDER * (p + VORSPANNUNG); }
    else {
      // freie Zunge: dünnes Blatt, schwingt um die Ruhelage auf beide Seiten und klingt ab (kein Anschlag, nur Feder und Dämpfung)
      const pa = -ZUNGE_FREI * p - ZUNGE_DAEMPF * pv;
      pv += pa * SCHRITT; p += pv * SCHRITT;
      if (p > max * 1.2) { p = max * 1.2; if (pv > 0) pv = 0; }
      if (p < -max) { p = -max; if (pv < 0) pv = 0; }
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
    if (w === 0 && Math.abs(pv) < 0.5 && (kontakt || Math.abs(p) < 0.02)) { if (++ruhe > 240) break; } else ruhe = 0;
  }
  return { winkel: Float32Array.from(winkel), zunge: Float32Array.from(zunge), anschlaege, dauer: i * SCHRITT, ende: a, feld: feldVon(a, felder), omega0, zurueck, zungeEnde: p };
}

/** Klemmt eine gemessene Wischgeschwindigkeit auf den zulässigen Bereich (Grad/s). */
export const klemme = (omega: number): number => Math.min(OMEGA_MAX, Math.max(OMEGA_MIN, omega));

let arbeiter: Worker | null | undefined;
let zaehler = 0;
/** Wie `simuliere`, aber in einem Worker (kein ausgelassenes Bild beim Anstoßen); ohne Worker rechnet es direkt. */
export function bahnAsync(felder: number, start: number, omega0: number, zungeStart = 0): Promise<Bahn> {
  if (arbeiter === undefined) {
    try { arbeiter = new Worker(new URL('./physik.worker.ts', import.meta.url), { type: 'module' }); } catch { arbeiter = null; }
  }
  const w = arbeiter;
  if (!w) return Promise.resolve(simuliere(felder, start, omega0, zungeStart));
  const id = ++zaehler;
  return new Promise((ok) => {
    const fertig = (e: MessageEvent<{ id: number; bahn: Bahn }>) => { if (e.data.id !== id) return; w.removeEventListener('message', fertig); ok(e.data.bahn); };
    w.addEventListener('message', fertig);
    w.addEventListener('error', () => { arbeiter = null; ok(simuliere(felder, start, omega0, zungeStart)); }, { once: true });
    w.postMessage({ id, felder, start, omega0, zungeStart });
  });
}
