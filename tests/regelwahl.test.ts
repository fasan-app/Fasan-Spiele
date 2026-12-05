// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Regelwahl (A31): Texte je Spiel vollständig, Vorlagen und Klassen stimmig, und im Glücksrad hat jede erreichbare
// Phase eine Bedienung (kein Mensch sitzt fest). MPL-2.0
import { describe, expect, it } from 'vitest';
import { FREI, klasse, bereinige, type Varianten } from '../src/kern/varianten';
import { fehlendeSchluessel, sicher, pruefe, vorlageSatz, mitFeld, vorsatz, klassenName, feldName, wertName } from '../src/ui/regelwahl';
import { VARIANTEN as GLUECK, regeln, wertungsKlasse, type S, type Z } from '../src/spiele/gluecksrad/regeln';
import { VARIANTEN as DAME } from '../src/spiele/dame/regeln';
import { BEDIENUNG, BLATT_PHASEN, BLATT_ZUEGE } from '../src/spiele/gluecksrad/bedienung';
import { kiZug } from '../src/spiele/gluecksrad/ki';
import { RAETSEL } from '../src/spiele/gluecksrad/raetsel';
import { Strom } from '../src/kern/zufall';
import { sprache } from '../src/texte';

const SPIELE: [string, Varianten][] = [['gluecksrad', GLUECK], ['dame', DAME]];

describe('Regelwahl: Texte und Vorlagen', () => {
  for (const [id, v] of SPIELE) {
    it(`${id}: jede Vorlage, jedes Feld und jeder Wert hat einen Text`, () => {
      expect(fehlendeSchluessel(vorsatz(id), v)).toEqual([]);
    });
    it(`${id}: jede Vorlage ergibt als Satz genau ihre Klasse; jede einzelne Änderung führt zu einer anderen Klasse`, () => {
      for (const n of Object.keys(v.vorlagen)) {
        const satz = vorlageSatz(v, n);
        expect(klasse(v, satz)).toBe(n);
        for (const [f, feld] of Object.entries(v.felder)) for (const w of feld.werte) {
          if (w === satz[f]) continue;
          expect(klasse(v, mitFeld(v, satz, f, w)), `${n}: ${f}=${w}`).not.toBe(n);
        }
      }
    });
  }
  it('ein fehlender Text fällt auf: ohne Eintrag meldet die Prüfung den Schlüssel', () => {
    const v: Varianten = { felder: { neu: { werte: ['a', 'b'], standard: 'a' } }, vorlagen: { x: { neu: 'a' } } };
    expect(fehlendeSchluessel('spiel.regel', v)).toEqual(['spiel.regel.vorlage.x', 'spiel.regel.feld.neu', 'spiel.regel.wert.neu.a', 'spiel.regel.wert.neu.b']);
  });
  it('Namen: Vorlage, „frei“, Feld und Wert in der Leitsprache', () => {
    sprache.code = 'de';
    expect(klassenName('gluecksrad.regel', 'fernsehen')).toBe('Fernsehen');
    expect(klassenName('gluecksrad.regel', FREI)).toBe('Frei');
    expect(feldName('dame.regel', 'dame')).toBe('Dame');
    expect(wertName('dame.regel', 'dame', 'flug')).toBe('Flugdame');
    expect(wertName('gluecksrad.regel', 'joker', 'an')).toBe('An');
    expect(feldName('gluecksrad.regel', 'joker')).toBe('Extradreh (2016: Joker)');
    expect(wertName('gluecksrad.regel', 'runden', 3)).toBe('3');
  });
  it('Gespeichertes oder Fremdes: ungültig wird zum Standard, nie halb übernommen', () => {
    expect(sicher(GLUECK, { runden: 99 })).toEqual(bereinige(GLUECK, {}));
    expect(sicher(GLUECK, { zusatz: 1 })).toEqual(bereinige(GLUECK, {}));
    expect(sicher(GLUECK, 'x')).toEqual(bereinige(GLUECK, {}));
    expect(sicher(GLUECK, { runden: 5 }).runden).toBe(5);
    expect(pruefe(GLUECK, { runden: 99 })).toBeNull();
    expect(pruefe(DAME, { dame: 'einfach' })?.klasse).toBe('einfach'); // Standardwerte der anderen Felder ergeben genau die Vorlage
    expect(pruefe(DAME, { dame: 'einfach', mehrheit: 'pflicht' })?.klasse).toBe(FREI);
  });
  it('Standard ist bei beiden Spielen eine Vorlage und damit gewertet', () => {
    expect(klasse(GLUECK, bereinige(GLUECK, {}))).toBe('fernsehen');
    expect(klasse(DAME, bereinige(DAME, {}))).toBe('deutsch');
  });
});

describe('Glücksrad: jede Phase hat eine Bedienung', () => {
  it('Partien mit allen Feldern: jede erreichte Phase steht in BEDIENUNG, Blatt-Phasen bieten genau die vorgesehenen Zugarten an', () => {
    const z = Strom.frisch(), gesehen = new Set<string>();
    for (let p = 0; p < 400; p++) {
      const n = 1 + z.zahl(3), runden = 1 + z.zahl(5), raetsel = z.mische([...RAETSEL]).slice(0, runden);
      const satz = { runden, joker: z.zahl(2) ? 'an' : 'aus', vokalfeld: 'an', ueberraschung: 'an', risiko: z.zahl(2) ? 'frage' : 'verdeckt', bonus: 'an', superspiel: 'an', zeitsignal: z.zahl(2) ? 'an' : 'aus' };
      let s: S = regeln.start(n, { raetsel, beginner: z.zahl(n), regelsatz: satz });
      expect(wertungsKlasse(s)).toBe(FREI);
      for (let k = 0; k < 4000 && !regeln.ende(s); k++) {
        gesehen.add(s.phase);
        expect(BEDIENUNG[s.phase], `Phase ${s.phase}`).toBeDefined();
        if (BEDIENUNG[s.phase] === 'blatt') {
          const arten = new Set(regeln.zuege(s).map((x: Z) => x.t)), erlaubt = BLATT_ZUEGE[s.phase]!;
          expect([...arten].sort(), s.phase).toEqual([...erlaubt].sort());
        }
        s = regeln.ziehe(s, kiZug(s, 1 + z.zahl(5), z));
      }
      expect(regeln.ende(s)).not.toBeNull();
    }
    for (const ph of BLATT_PHASEN) expect(gesehen.has(ph), `Phase ${ph} kam nie vor`).toBe(true);
    for (const ph of ['drehen', 'buchstabe', 'vokalfrei', 'rundenende', 'pflicht']) expect(gesehen.has(ph), ph).toBe(true);
  });
  it('Partie mit Vorlage (ohne neue Felder) ist gewertet, mit einem neuen Feld frei', () => {
    const raetsel = RAETSEL.slice(0, 3);
    expect(wertungsKlasse(regeln.start(2, { raetsel, regelsatz: { runden: 3 } }))).toBe('fernsehen');
    expect(wertungsKlasse(regeln.start(2, { raetsel, regelsatz: { runden: 3, risiko: 'frage' } }))).toBe(FREI);
    expect(wertungsKlasse(regeln.start(2, { raetsel: RAETSEL.slice(0, 1), regelsatz: { runden: 1 } }))).toBe('fernsehkurz');
  });
});
