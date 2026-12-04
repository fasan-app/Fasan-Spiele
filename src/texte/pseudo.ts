// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Pseudosprache für Tests: jeder deutsche Text um gut 40 % verlängert, mit Akzenten und Klammern. Zerfällt das
// Layout hier nicht, zerfällt es auch in Sprachen mit längeren Wörtern nicht (übliche Prüfung „Pseudo-Lokalisierung“). MPL-2.0
import { de } from './de';
const AKZENT: Record<string, string> = { a: 'á', e: 'ë', i: 'ï', o: 'ø', u: 'ü', A: 'Å', E: 'É', O: 'Ö', c: 'ç', n: 'ñ' };
const lang = (s: string) => {
  if (!s) return s;
  const teile = s.split(/(\{\d+\})/); // Platzhalter bleiben
  const neu = teile.map((p) => (/^\{\d+\}$/.test(p) ? p : p.replace(/[aeiouAEOcn]/g, (c) => AKZENT[c] ?? c))).join('');
  return `⟦${neu}${'·'.repeat(Math.ceil(s.length * 0.4))}⟧`;
};
export const pseudo = Object.fromEntries(Object.entries(de).map(([k, v]) => [k, v.split('\n').map(lang).join('\n')])) as Record<keyof typeof de, string>;
