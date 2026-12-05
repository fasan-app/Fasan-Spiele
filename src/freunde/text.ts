// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freundesystem: Text säubern. Chat ist nur Text: nichts davon wird als Link oder HTML gezeigt (die Oberfläche setzt
// ihn als Textknoten). Zusätzlich fliegen Steuerzeichen und die unsichtbaren Umschalter der Schreibrichtung raus (Trojan Source,
// CVE-2021-42574: U+202A–202E, U+2066–2069), außerdem unsichtbare Breiten- und Formatzeichen, die Namen vortäuschen können. MPL-2.0
import { GRENZEN } from './typen';

// eslint-disable-next-line no-control-regex
const STEUER = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const UNSICHTBAR = /[​-‏‪-‮⁠-⁤⁦-⁩﻿­؜᠎]/g;

function saeubern(roh: unknown, max: number, zeilen: boolean): string {
  if (typeof roh !== 'string') return '';
  let s = roh.normalize('NFC').replace(STEUER, '').replace(UNSICHTBAR, '').replace(/\r\n?/g, '\n');
  s = zeilen ? s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  s = s.trim();
  const cp = [...s];
  return cp.length > max ? cp.slice(0, max).join('').trimEnd() : s;
}

/// Chat-Text: höchstens 500 Zeichen, Zeilenumbrüche erlaubt (nie mehr als eine Leerzeile). Leer heißt: nicht senden.
export const chatText = (roh: unknown): string => saeubern(roh, GRENZEN.textMax, true);
/// Anzeigename: eine Zeile, höchstens 40 Zeichen.
export const anzeigeName = (roh: unknown): string => saeubern(roh, GRENZEN.nameMax, false);
