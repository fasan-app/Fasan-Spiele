// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vorführungen für die animierte Anleitung: je Spiel eine Folge von Gesten auf der Miniatur (Koordinaten 0–48).
// `schritt` ist der Schritt der Anleitung, der dabei hervorgehoben wird. Spiele ohne eigene Folge bekommen eine passende Grundform. MPL-2.0
import type { SpielEintrag } from './katalog';

export interface Geste { art: 'tipp' | 'halten' | 'wisch'; x: number; y: number; zx?: number; zy?: number; schritt?: number; text?: string; dauer?: number }

const t = (x: number, y: number, schritt: number, text?: string, dauer?: number): Geste => ({ art: 'tipp', x, y, schritt, text, dauer });
const h = (x: number, y: number, schritt: number, text?: string): Geste => ({ art: 'halten', x, y, schritt, text, dauer: 1800 });
const w = (x: number, y: number, zx: number, zy: number, schritt: number, text?: string): Geste => ({ art: 'wisch', x, y, zx, zy, schritt, text, dauer: 1300 });

const FOLGEN: Record<string, Geste[]> = {
  reaktion: [t(24, 24, 1, 'geste.warten', 1600), t(24, 24, 2, 'geste.jetztTippen', 900)],
  gruen: [t(17, 20, 1, 'geste.gruenTippen'), t(33, 31, 2, 'geste.rotNichtTippen', 1600)],
  wahl: [t(12, 24, 1, 'geste.links'), t(38, 24, 1, 'geste.rechts')],
  farbwort: [t(24, 18, 1, 'geste.schriftfarbeZaehlt'), t(24, 36, 1)],
  timing: [t(24, 27, 1, 'geste.start'), t(24, 27, 2, 'geste.undStopp', 2000)],
  ziele: [t(30, 18, 1, 'geste.zielTreffen'), t(14, 34, 1)],
  zahlentafel: [t(24, 25, 1, 'geste.z1'), t(11, 38, 1, 'geste.z2'), t(11, 38, 1, 'geste.z3')],
  leuchtfelder: [t(24, 10, 1, 'geste.nachtippen'), t(38, 38, 1)],
  tonfolge: [t(34, 14, 1, 'geste.nachspielen'), t(34, 34, 1), t(14, 34, 1)],
  lichter: [t(18, 18, 0, 'geste.lampeTippen'), t(30, 30, 0), t(18, 30, 1)],
  z2048: [w(36, 24, 12, 24, 0, 'geste.wischen'), w(24, 12, 24, 36, 1, 'geste.gleicheVerschmelzen')],
  minen: [t(10, 10, 0, 'geste.aufdecken'), h(32, 32, 2, 'geste.langDrueckenFahne'), t(16, 21, 3)],
  schiebe: [t(38, 31, 0, 'geste.steinSchieben'), t(24, 38, 0)],
  fluten: [t(24, 44, 0, 'geste.farbeWaehlen'), t(36, 44, 0)],
  bloecke: [t(30, 30, 0, 'geste.gruppeTippen'), t(14, 22, 1)],
  schlange: [w(20, 30, 20, 12, 0, 'geste.wischenLenkt'), w(30, 14, 42, 14, 1)],
  wortraten: [t(14, 44, 0, 'geste.buchstabeRaten'), t(34, 44, 0)],
  atem: [h(24, 24, 1, 'geste.einatmen'), h(24, 24, 1, 'geste.ausatmen')],
  vier: [t(24, 6, 0, 'geste.spalteTippen'), t(32, 6, 1)],
  sperrsteine: [t(24, 44, 0, 'geste.wuerfeln', 700), t(14, 38, 4, 'geste.figurTippen'), t(24, 28, 4, 'geste.zielTippen')],
  muehle: [t(13, 13, 0, 'geste.muehleSetzen'), t(35, 24, 1, 'geste.zugSetzen', 900), t(24, 42, 1), t(35, 35, 2, 'geste.muehleSchlagen')],
  dame: [t(12, 36, 0, 'geste.dameZiehen'), t(24, 24, 1), t(36, 12, 2, 'geste.dameSchlagen')],
  tauziehen: [t(24, 36, 1, 'geste.schnellTippen', 500), t(24, 36, 2, undefined, 500)],
  kartoffel: [t(24, 28, 1, 'geste.zeichenTippen'), t(24, 28, 2, 'geste.weitergeben')],
  gluecksrad: [t(50, 46, 1, 'geste.drehen'), t(30, 86, 1, 'geste.konsonantTippen'), t(76, 94, 4, 'geste.loesen')],
  zufallsrad: [w(14, 30, 36, 14, 0, 'geste.kraeftigWischen'), t(24, 26, 2, 'geste.ergebnisStehtFest')],
  quiz: [t(30, 13, 1, 'geste.sicherheitWaehlen'), t(24, 34, 2, 'geste.antwortTippen')],
  raumblick: [t(24, 24, 1, 'geste.imKopfDrehen', 1800), t(30, 36, 2, 'geste.passendeTippen')],
  buehne: [t(20, 41, 1, 'geste.imTaktTippen', 900), t(32, 41, 1, undefined, 700), h(16, 41, 2, 'geste.langeNoteHalten')],
  mauerbrecher: [t(24, 41, 1, 'geste.abschiessen'), w(16, 41, 34, 41, 0, 'geste.schlaegerZiehen')],
  paddel: [w(18, 38, 34, 38, 0, 'geste.schlaegerZiehen'), w(34, 38, 22, 38, 1)],
  weltraum: [h(24, 36, 1, 'geste.haltenSchiessen'), w(16, 36, 34, 36, 0, 'geste.ziehenFliegen')],
  stadtschutz: [t(30, 26, 1, 'geste.wolkeSetzen'), t(12, 20, 2)],
  flattern: [t(24, 30, 0, 'geste.tippenHoch', 700), t(24, 30, 0, undefined, 700), t(24, 30, 1, undefined, 1100)],
  wuestenlauf: [t(24, 30, 1, 'geste.springen'), h(24, 30, 1, 'geste.haltenHoeher')],
};

const GRUND: Record<SpielEintrag['kategorie'], Geste[]> = {
  reaktion: [t(24, 24, 1, 'geste.tippen')], gedaechtnis: [t(16, 16, 0, 'geste.merken', 1600), t(32, 32, 1, 'geste.antippen')],
  lernen: [t(24, 38, 1, 'geste.antwortTippen')], raetsel: [t(24, 24, 0, 'geste.tippen')], arcade: [w(14, 38, 34, 38, 0, 'geste.ziehen')],
  musik: [t(24, 40, 1, 'geste.imTakt')], brett: [t(24, 10, 0, 'geste.zugSetzen')], ruhe: [h(24, 24, 1, 'geste.atmen')],
};

export function gesten(spiel: SpielEintrag): Geste[] {
  const f = FOLGEN[spiel.id] ?? GRUND[spiel.kategorie];
  return f.map((g) => ({ ...g, schritt: Math.min(g.schritt ?? 0, spiel.anleitung.length - 1) }));
}
