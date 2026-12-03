// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Rechenaufgaben: Einmaleins (1–10) und Kopfrechnen (Plus/Minus bis 100, Mal bis 12×12). Ergebnisse nie negativ. MPL-2.0
import type { Strom } from '../../kern/zufall';

export interface Aufgabe { text: string; loesung: number }
export function einmaleins(st: Strom): Aufgabe {
  const a = st.zahl(9) + 2, b = st.zahl(9) + 2;
  return { text: `${a} · ${b}`, loesung: a * b };
}
export function kopfrechnen(st: Strom): Aufgabe {
  const art = st.zahl(4);
  if (art === 0) { const a = st.zahl(90) + 10, b = st.zahl(90) + 10; return { text: `${a} + ${b}`, loesung: a + b }; }
  if (art === 1) { const a = st.zahl(90) + 10, b = st.zahl(a - 1) + 1; return { text: `${a} − ${b}`, loesung: a - b }; }
  if (art === 2) { const a = st.zahl(11) + 2, b = st.zahl(11) + 2; return { text: `${a} · ${b}`, loesung: a * b }; }
  const b = st.zahl(11) + 2, l = st.zahl(11) + 2;
  return { text: `${b * l} : ${b}`, loesung: l };
}
