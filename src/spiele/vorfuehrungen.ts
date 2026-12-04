// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vorführungen für die animierte Anleitung: je Spiel eine Folge von Gesten auf der Miniatur (Koordinaten 0–48).
// `schritt` ist der Schritt der Anleitung, der dabei hervorgehoben wird. Spiele ohne eigene Folge bekommen eine passende Grundform. MPL-2.0
import type { SpielEintrag } from './katalog';

export interface Geste { art: 'tipp' | 'halten' | 'wisch'; x: number; y: number; zx?: number; zy?: number; schritt?: number; text?: string; dauer?: number }

const t = (x: number, y: number, schritt: number, text?: string, dauer?: number): Geste => ({ art: 'tipp', x, y, schritt, text, dauer });
const h = (x: number, y: number, schritt: number, text?: string): Geste => ({ art: 'halten', x, y, schritt, text, dauer: 1800 });
const w = (x: number, y: number, zx: number, zy: number, schritt: number, text?: string): Geste => ({ art: 'wisch', x, y, zx, zy, schritt, text, dauer: 1300 });

const FOLGEN: Record<string, Geste[]> = {
  reaktion: [t(24, 24, 1, 'warten …', 1600), t(24, 24, 2, 'jetzt tippen!', 900)],
  gruen: [t(17, 20, 1, 'Grün: tippen'), t(33, 31, 2, 'Rot: nicht tippen', 1600)],
  wahl: [t(12, 24, 1, 'links'), t(38, 24, 1, 'rechts')],
  farbwort: [t(24, 18, 1, 'Schriftfarbe zählt'), t(24, 36, 1)],
  timing: [t(24, 27, 1, 'Start'), t(24, 27, 2, '… und stopp', 2000)],
  ziele: [t(30, 18, 1, 'Ziel treffen'), t(14, 34, 1)],
  zahlentafel: [t(24, 25, 1, '1'), t(11, 38, 1, '2'), t(11, 38, 1, '3')],
  leuchtfelder: [t(24, 10, 1, 'nachtippen'), t(38, 38, 1)],
  tonfolge: [t(34, 14, 1, 'nachspielen'), t(34, 34, 1), t(14, 34, 1)],
  lichter: [t(18, 18, 0, 'Lampe tippen'), t(30, 30, 0), t(18, 30, 1)],
  z2048: [w(36, 24, 12, 24, 0, 'wischen'), w(24, 12, 24, 36, 1, 'gleiche verschmelzen')],
  minen: [t(10, 10, 0, 'aufdecken'), h(32, 32, 2, 'lang drücken: Fahne'), t(16, 21, 3)],
  schiebe: [t(38, 31, 0, 'Stein schieben'), t(24, 38, 0)],
  fluten: [t(24, 44, 0, 'Farbe wählen'), t(36, 44, 0)],
  bloecke: [t(30, 30, 0, 'Gruppe tippen'), t(14, 22, 1)],
  schlange: [w(20, 30, 20, 12, 0, 'wischen lenkt'), w(30, 14, 42, 14, 1)],
  wortraten: [t(14, 44, 0, 'Buchstabe raten'), t(34, 44, 0)],
  atem: [h(24, 24, 1, 'einatmen …'), h(24, 24, 1, '… ausatmen')],
  vier: [t(24, 6, 0, 'Spalte tippen'), t(32, 6, 1)],
  tauziehen: [t(24, 36, 1, 'schnell tippen', 500), t(24, 36, 2, undefined, 500)],
  kartoffel: [t(24, 28, 1, 'Zeichen tippen'), t(24, 28, 2, 'weitergeben!')],
  gluecksrad: [t(50, 46, 1, 'drehen'), t(30, 86, 1, 'Konsonant tippen'), t(76, 94, 4, 'lösen')],
  zufallsrad: [w(14, 30, 36, 14, 0, 'kräftig wischen'), t(24, 26, 2, 'Ergebnis steht fest')],
  quiz: [t(30, 13, 1, 'Sicherheit wählen'), t(24, 34, 2, 'Antwort tippen')],
  raumblick: [t(24, 24, 1, 'im Kopf drehen', 1800), t(30, 36, 2, 'passende tippen')],
  buehne: [t(20, 41, 1, 'im Takt tippen', 900), t(32, 41, 1, undefined, 700), h(16, 41, 2, 'lange Note halten')],
  mauerbrecher: [t(24, 41, 1, 'abschießen'), w(16, 41, 34, 41, 0, 'Schläger ziehen')],
  paddel: [w(18, 38, 34, 38, 0, 'Schläger ziehen'), w(34, 38, 22, 38, 1)],
  weltraum: [h(24, 36, 1, 'halten = schießen'), w(16, 36, 34, 36, 0, 'ziehen = fliegen')],
  stadtschutz: [t(30, 26, 1, 'Wolke setzen'), t(12, 20, 2)],
  flattern: [t(24, 30, 0, 'tippen = hoch', 700), t(24, 30, 0, undefined, 700), t(24, 30, 1, undefined, 1100)],
  wuestenlauf: [t(24, 30, 1, 'springen'), h(24, 30, 1, 'halten = höher')],
};

const GRUND: Record<SpielEintrag['kategorie'], Geste[]> = {
  reaktion: [t(24, 24, 1, 'tippen')], gedaechtnis: [t(16, 16, 0, 'merken', 1600), t(32, 32, 1, 'antippen')],
  lernen: [t(24, 38, 1, 'Antwort tippen')], raetsel: [t(24, 24, 0, 'tippen')], arcade: [w(14, 38, 34, 38, 0, 'ziehen')],
  musik: [t(24, 40, 1, 'im Takt')], brett: [t(24, 10, 0, 'Zug setzen')], ruhe: [h(24, 24, 1, 'atmen')],
};

export function gesten(spiel: SpielEintrag): Geste[] {
  const f = FOLGEN[spiel.id] ?? GRUND[spiel.kategorie];
  return f.map((g) => ({ ...g, schritt: Math.min(g.schritt ?? 0, spiel.anleitung.length - 1) }));
}
