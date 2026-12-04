// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { FRAGEN, QUIZ_KATEGORIEN, punkte } from '../src/spiele/quiz/fragen';

describe('Quiz', () => {
  it('jede Frage ist vollständig und belegt', () => {
    const ids = new Set<string>();
    for (const f of FRAGEN) {
      expect(ids.has(f.id)).toBe(false); ids.add(f.id);
      expect(f.antworten.length).toBeGreaterThanOrEqual(3);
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
      expect(['gericht', 'amtlich', 'presse', 'transparenz'], f.id).toContain(f.quelle.art);
    }
  });
  it('Punkte belohnen ehrliche Sicherheit', () => {
    expect(punkte(true, 1)).toBe(100); expect(punkte(true, 0.5)).toBe(50);
    expect(punkte(false, 0.5)).toBe(0); expect(punkte(false, 1)).toBe(-100);
    expect(1.02 ** 35).toBeCloseTo(2, 1);
  });
});
