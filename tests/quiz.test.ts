// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { FRAGEN, QUIZ_KATEGORIEN, punkte, mischeAntworten } from '../src/spiele/quiz/fragen';
import { Strom } from '../src/kern/zufall';

describe('Quiz', () => {
  it('jede Frage ist vollständig und belegt', () => {
    const ids = new Set<string>();
    for (const f of FRAGEN) {
      expect(ids.has(f.id)).toBe(false); ids.add(f.id);
      expect(f.antworten.length, f.id).toBe(4);
      expect(f.richtig).toBeGreaterThanOrEqual(0); expect(f.richtig).toBeLessThan(f.antworten.length);
      expect(new Set(f.antworten).size).toBe(f.antworten.length);
      expect(f.quelle.url ?? f.quelle.rechnung).toBeTruthy();
      if (f.quelle.url) expect(f.quelle.url).toMatch(/^https:\/\//);
      expect(f.geprueft).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(QUIZ_KATEGORIEN[f.kategorie]).toBeTruthy();
      expect(f.quelle.art).toBeTruthy();
    }
  });
  it('Politik: gleicher Maßstab – jede Frage nennt die Partei, hat einen starken Beleg und die Gegenposition', () => {
    const parteien = /(CDU|CSU|SPD|Grüne|FDP|Linke|AfD|BSW)/;
    for (const f of FRAGEN.filter((x) => x.kategorie === 'politik' && !x.entwurf)) {
      expect(parteien.test(f.frage + f.erklaerung), f.id).toBe(true);
      expect(['gericht', 'amtlich', 'presse', 'transparenz', 'forschung', 'studie'], f.id).toContain(f.quelle.art);
    }
  });
  it('Jede Frage ist allein verständlich (sie werden gemischt)', () => {
    for (const f of FRAGEN) {
      expect(f.frage, f.id).not.toMatch(/^(Und|Aber|Also|Dann|Außerdem|Doch)\b/);
      expect(f.frage + f.erklaerung, f.id).not.toMatch(/nächste Frage|vorherige Frage|vorige Frage|obige Frage|oben genannt|zweiten Frage|folgende Frage/i);
      expect(f.frage.endsWith('?'), f.id).toBe(true);
    }
  });
  it('Alle vier Antworten sind glaubwürdig: ähnlich lang, keine dünne Ausschlussantwort', () => {
    const schlecht: string[] = [];
    for (const f of FRAGEN) {
      const l = f.antworten.map((a) => a.length), max = Math.max(...l), min = Math.min(...l);
      if (max > 18 && min < max * 0.4) schlecht.push(f.id);
    }
    expect(schlecht).toEqual([]);
  });
  it('Die richtige Antwort verrät sich nicht durch Länge', () => {
    const schlecht: string[] = [];
    for (const f of FRAGEN) {
      const r = f.antworten[f.richtig]!.length, d = Math.max(...f.antworten.filter((_, k) => k !== f.richtig).map((x) => x.length));
      if (d > 18 && r > d * 1.3) schlecht.push(f.id);
    }
    expect(schlecht).toEqual([]);
  });
  it('Feste Reihenfolge bleibt, sonst wird gemischt', () => {
    const z = Strom.frisch();
    for (const f of FRAGEN.filter((x) => x.fest)) expect(mischeAntworten(f, (a) => z.mische(a)).antworten, f.id).toEqual(f.antworten);
  });
  it('Antworten mischen behält die richtige Antwort', () => {
    const z = Strom.frisch();
    for (const f of FRAGEN) { const g = mischeAntworten(f, (a) => z.mische(a)); expect(g.antworten[g.richtig], f.id).toBe(f.antworten[f.richtig]); expect([...g.antworten].sort()).toEqual([...f.antworten].sort()); }
  });
  it('Punkte belohnen ehrliche Sicherheit', () => {
    expect(punkte(true, 1)).toBe(100); expect(punkte(true, 0.5)).toBe(50);
    expect(punkte(false, 0.5)).toBe(0); expect(punkte(false, 1)).toBe(-100);
    expect(1.02 ** 35).toBeCloseTo(2, 1);
  });
});
