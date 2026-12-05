// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Zeitangaben für Freunde: als Datum und Uhrzeit, nicht „vor 3 Min.“ (Regelwerk 2.19). Sprache folgt der App. MPL-2.0
import { sprache } from '../../texte';

const loc = () => (sprache.code === 'qps' ? 'de' : sprache.code);
export const zeitText = (sek: number): string => new Date(sek * 1000).toLocaleString(loc(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
export const uhrText = (sek: number): string => new Date(sek * 1000).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
export const tagText = (sek: number): string => new Date(sek * 1000).toLocaleDateString(loc(), { day: 'numeric', month: 'numeric' });
