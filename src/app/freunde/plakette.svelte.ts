// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Zähler für den Reiter „Freunde“ (neue Anfragen, Einladungen, ungelesene Nachrichten). Bewusst winzig, damit der Rahmen
// ihn laden kann, ohne den Freundesdienst (Schlüssel, Relays) mitzuziehen. MPL-2.0
export const plakette = $state({ n: 0 });

const FLAGGE = 'fasan.freunde';
/// Ob es auf diesem Gerät Freunde, Anfragen oder Sperren gibt (nur ein Ja/Nein im Browser-Speicher, keine Namen): dann startet der Dienst im Hintergrund.
export const freundeAktiv = (): boolean => { try { return localStorage.getItem(FLAGGE) === '1'; } catch { return false; } };
export const freundeAktivSetzen = (an: boolean): void => { try { if (an) localStorage.setItem(FLAGGE, '1'); else localStorage.removeItem(FLAGGE); } catch { /* ohne Speicher: kein Hintergrundstart */ } };
