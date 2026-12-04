// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bühne, reine Logik: Lieder aus Notentext lesen, daraus je Instrument und Stufe die fallenden Noten („Spur“)
// bauen und Treffer bewerten. Ohne Oberfläche, voll getestet. MPL-2.0

export type Instrument = 'gitarre' | 'schlagzeug' | 'klavier' | 'geige';
export type Stufe = 0 | 1 | 2 | 3; // Leicht, Mittel, Schwer, Profi

/** Ein Ton der Melodie: Tonhöhe als MIDI-Nummer (null = Pause), Beginn und Länge in Schlägen. */
export interface Ton { midi: number | null; beginn: number; laenge: number }
export interface Lied { id: string; name: string; herkunft: string; bpm: number; takt: number; melodie: Ton[] }
/** Eine fallende Note: Bahn, Zeit in Sekunden ab Liedbeginn, Haltedauer (0 = antippen), Klang (MIDI oder Trommel). */
export interface Note { bahn: number; zeit: number; halten: number; klang: number }

const STUFEN_NAME = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
const HALB: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11, B: 11 };

/** „C4“ → 60, „Fis4“ / „F#4“ → 66, „Es4“ / „Eb4“ → 63. */
export function midi(name: string): number {
  const m = /^([A-H])(is|es|s|#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`Unbekannter Ton: ${name}`);
  const basis = HALB[m[1]!]!;
  const vz = m[2] === 'is' || m[2] === '#' ? 1 : m[2] === 'es' || m[2] === 's' || m[2] === 'b' ? -1 : 0;
  return 12 * (Number(m[3]) + 1) + basis + vz;
}
export const frequenz = (m: number): number => 440 * 2 ** ((m - 69) / 12);
export const tonName = (m: number): string => `${STUFEN_NAME[[0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12]!]}${Math.floor(m / 12) - 1}`;

/**
 * Notentext lesen. Ein Ton ist „E4“, dahinter die Länge: ohne Zeichen 1 Schlag, „/“ ½, „//“ ¼, „.“ 1½, „-“ 2, „=“ 3, „~“ 4.
 * „r“ ist eine Pause (mit denselben Längen), „|“ trennt Takte (nur zur Lesbarkeit).
 */
export function lesen(text: string): Ton[] {
  const LAENGE: Record<string, number> = { '': 1, '/': 0.5, '//': 0.25, '.': 1.5, '/.': 0.75, '-': 2, '-.': 3, '=': 3, '~': 4 };
  const toene: Ton[] = [];
  let t = 0;
  for (const wort of text.split(/\s+/).filter((w) => w && w !== '|')) {
    const m = /^([A-Hr][a-z#]*\d?)(\/\/|\/\.|\/|\.|-\.|-|=|~)?$/.exec(wort);
    if (!m) throw new Error(`Unlesbar: ${wort}`);
    const l = LAENGE[m[2] ?? '']!;
    toene.push({ midi: m[1] === 'r' ? null : midi(m[1]!), beginn: t, laenge: l });
    t += l;
  }
  return toene;
}

export const BAHNEN: Record<Instrument, number[]> = { gitarre: [3, 4, 5, 5], klavier: [3, 4, 5, 6], geige: [3, 4, 4, 4], schlagzeug: [3, 4, 4, 5] };
/** Namen der Stufen als Schlüssel der Sprachdateien */
export const STUFE_NAME = ['arcade.opt.leicht', 'buehne.mittel', 'arcade.opt.schwer', 'arcade.opt.profi'] as const;
/** Trommeln: Bahn → Klang (35 Bass, 38 Snare, 42 Hi-Hat, 45 Tom, 49 Becken; Nummern wie General MIDI). */
export const TROMMELN = [35, 38, 42, 45, 49];

/**
 * Spur bauen. Melodie-Instrumente: Tonhöhen werden der Reihe nach auf die Bahnen verteilt (tief links, hoch rechts),
 * wie man es von Rhythmusspielen kennt – nie umgekehrt, damit die Melodie sichtbar bleibt. Leichte Stufen lassen kurze Töne weg.
 * Schlagzeug: ein Grundschlag passend zum Takt, schwerere Stufen mit mehr Schlägen. Tempo: `faktor` (0,75 = langsamer).
 */
export function spur(lied: Lied, instrument: Instrument, stufe: Stufe, faktor = 1): Note[] {
  const bahnen = BAHNEN[instrument][stufe]!;
  const sek = 60 / (lied.bpm * faktor);
  if (instrument === 'schlagzeug') return trommelSpur(lied, stufe, bahnen, sek);
  const toene = lied.melodie.filter((t) => t.midi !== null);
  const mindest = [1, 0.5, 0.25, 0][stufe]!; // kürzester gespielter Ton in Schlägen
  const gewaehlt = toene.filter((t) => t.laenge >= mindest || t.beginn % 1 === 0);
  // Verteilen: kleinste bis größte Tonhöhe gleichmäßig über die Bahnen, gleiche Höhe = gleiche Bahn.
  const hoehen = [...new Set(gewaehlt.map((t) => t.midi!))].sort((a, b) => a - b);
  const bahnVon = (m: number) => hoehen.length <= bahnen ? Math.round(hoehen.indexOf(m) * (bahnen - 1) / Math.max(1, hoehen.length - 1))
    : Math.min(bahnen - 1, Math.floor(hoehen.indexOf(m) * bahnen / hoehen.length));
  const haltenAb = instrument === 'geige' ? 1 : 2; // Geige hält schon ab einem Schlag, sonst ab zwei
  return gewaehlt.map((t) => ({ bahn: bahnVon(t.midi!), zeit: t.beginn * sek, halten: t.laenge >= haltenAb ? t.laenge * sek * 0.85 : 0, klang: t.midi! }));
}

function trommelSpur(lied: Lied, stufe: Stufe, bahnen: number, sek: number): Note[] {
  const ende = Math.max(...lied.melodie.map((t) => t.beginn + t.laenge));
  const noten: Note[] = [];
  const b = (k: number) => Math.min(bahnen - 1, k); // Bahn 0 Bass, 1 Snare, 2 Hi-Hat, 3 Tom, 4 Becken
  for (let takt = 0; takt * lied.takt < ende; takt++) {
    const t0 = takt * lied.takt;
    for (let s = 0; s < lied.takt; s++) {
      const z = (t0 + s) * sek;
      const schwer = s === 0, zwei = lied.takt === 3 ? s > 0 : s % 2 === 1;
      if (schwer || (stufe >= 1 && lied.takt !== 3 && s === 2)) noten.push({ bahn: 0, zeit: z, halten: 0, klang: TROMMELN[0]! });
      if (zwei) noten.push({ bahn: 1, zeit: z, halten: 0, klang: TROMMELN[1]! });
      if (stufe >= 1 && !schwer && !zwei) noten.push({ bahn: b(2), zeit: z, halten: 0, klang: TROMMELN[2]! });
      if (stufe >= 2) noten.push({ bahn: b(2), zeit: z + sek / 2, halten: 0, klang: TROMMELN[2]! });
      if (stufe >= 2 && takt % 4 === 3 && s === lied.takt - 1) noten.push({ bahn: b(3), zeit: z + sek / 2, halten: 0, klang: TROMMELN[3]! });
      if (stufe >= 3 && takt % 4 === 0 && schwer) noten.push({ bahn: b(4), zeit: z, halten: 0, klang: TROMMELN[4]! });
    }
  }
  return noten.filter((n) => n.zeit < ende * sek).sort((a, c) => a.zeit - c.zeit || a.bahn - c.bahn);
}

/** Zeitfenster in Sekunden: so großzügig wie in bekannten Rhythmusspielen auf leichter Stufe. */
export const FENSTER = { perfekt: 0.045, gut: 0.09, knapp: 0.14 } as const;
export type Urteil = 'perfekt' | 'gut' | 'knapp' | 'daneben';
export function urteil(abstand: number): Urteil {
  const a = Math.abs(abstand);
  return a <= FENSTER.perfekt ? 'perfekt' : a <= FENSTER.gut ? 'gut' : a <= FENSTER.knapp ? 'knapp' : 'daneben';
}
export const PUNKTE: Record<Urteil, number> = { perfekt: 100, gut: 70, knapp: 40, daneben: 0 };

/** Multiplikator nach Serie: 1×, ab 10 2×, ab 20 3×, ab 30 4× (wie üblich). */
export const multiplikator = (serie: number): number => Math.min(4, 1 + Math.floor(serie / 10));

/** Sterne aus der Trefferquote (0–1) und dem Anteil perfekter Treffer. */
export function sterne(quote: number, perfektAnteil: number): number {
  return quote >= 0.98 && perfektAnteil >= 0.8 ? 5 : quote >= 0.92 ? 4 : quote >= 0.8 ? 3 : quote >= 0.6 ? 2 : quote >= 0.35 ? 1 : 0;
}

/** Sucht zur Eingabe auf `bahn` zur Zeit `t` die nächste noch offene Note im Fenster. */
export function naechste(noten: Note[], offen: boolean[], bahn: number, t: number): number {
  let best = -1, abstand = Infinity;
  for (let i = 0; i < noten.length; i++) {
    const n = noten[i]!;
    if (n.zeit > t + FENSTER.knapp) break;
    if (!offen[i] || n.bahn !== bahn) continue;
    const a = Math.abs(n.zeit - t);
    if (a <= FENSTER.knapp && a < abstand) { best = i; abstand = a; }
  }
  return best;
}

export interface Ergebnis { punkte: number; zaehler: Record<Urteil, number>; besteSerie: number; gesamt: number }
