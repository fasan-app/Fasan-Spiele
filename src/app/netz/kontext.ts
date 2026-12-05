// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Der Rahmen eines Spiels sagt dem Brett-Rahmen, ob es zu einem Online-Raum geöffnet wurde (#/online/<Raum>). MPL-2.0
import { getContext, setContext } from 'svelte';
const SCHLUESSEL = Symbol('fasan-online-raum');
export const onlineRaumSetzen = (tag: string | null) => setContext(SCHLUESSEL, tag);
export const onlineRaum = () => getContext<string | null | undefined>(SCHLUESSEL) ?? null;
