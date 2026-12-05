// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Pseudosprache für Tests (Code „qps“): jedes Wort um gut 40 % verlängert, mit Akzenten, der ganze Text in ⟦ ⟧. Wörter bleiben
// Wörter (der verlängerte Teil steht mitten im Wort und ist ein Stück des Wortes selbst), sodass Zeilenumbruch und Silbentrennung wie bei
// einer echten längeren Sprache arbeiten. Zerfällt das Layout hier nicht, zerfällt es auch in Sprachen mit längeren Wörtern nicht
// (übliche Prüfung „Pseudo-Lokalisierung“). Platzhalter {0} bleiben unverändert. MPL-2.0
import { de } from './de';
const AKZENT: Record<string, string> = { a: 'á', e: 'ë', i: 'ï', o: 'ø', u: 'ü', A: 'Å', E: 'É', O: 'Ö', c: 'ç', n: 'ñ' };
const akzent = (s: string) => s.replace(/[aeiouAEOcn]/g, (c) => AKZENT[c] ?? c);
/** Ein Wort um 40 % verlängern: ein Stück aus der Mitte wird verdoppelt (kurze Wörter bekommen mindestens ein Zeichen dazu). */
const dehne = (w: string) => {
  const buchstaben = w.match(/\p{L}/gu)?.length ?? 0;
  if (buchstaben < 2) return w;
  const k = Math.max(1, Math.round(buchstaben * 0.4)), m = Math.floor(w.length / 2) - Math.floor(k / 2), a = Math.max(0, m);
  return w.slice(0, a + k) + w.slice(a);
};
const lang = (s: string) => {
  if (!s) return s;
  const neu = s.split(/(\{\d+\})/).map((p) => (/^\{\d+\}$/.test(p) ? p : p.split(/(\s+)/).map((w) => (/^\s*$/.test(w) ? w : akzent(dehne(w)))).join(''))).join('');
  return `⟦${neu}⟧`;
};
export const pseudo = Object.fromEntries(Object.entries(de).map(([k, v]) => [k, v.split('\n').map(lang).join('\n')])) as Record<keyof typeof de, string>;
