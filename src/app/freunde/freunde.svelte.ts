// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freunde für die Oberfläche: ein Dienst (freunde/dienst.ts) je Seite, Ansicht als Svelte-Zustand. Verbindet sich erst,
// wenn es ein Profil gibt UND (die Freunde-Seite offen ist ODER es schon Freunde, Anfragen oder Sperren gibt). Die Relay-Liste ist
// dieselbe wie beim Online-Spielen (netz/relays.ts). MPL-2.0
import { IdbTresor } from '../../konto/konto';
import { FreundeDienst, type Ansicht } from '../../freunde/dienst';
import { relaysLesen } from '../../netz/relays';
import { plakette, freundeAktivSetzen } from './plakette.svelte';

export const freunde = $state<{ ansicht: Ansicht | null; laeuft: boolean }>({ ansicht: null, laeuft: false });

let dienstP: Promise<FreundeDienst> | null = null;

export function dienst(): Promise<FreundeDienst> {
  dienstP ??= (async () => {
    const r = await relaysLesen();
    const d = new FreundeDienst({ kontoTresor: new IdbTresor('konto'), ablage: new IdbTresor('freunde'), relays: r.relays, basis: location.origin + import.meta.env.BASE_URL });
    d.beobachten(() => {
      freunde.ansicht = d.ansicht();
      plakette.n = freunde.ansicht.zaehler.summe;
      if (d.hatAktivitaet) freundeAktivSetzen(true);
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') d.wecken(); });
    return d;
  })();
  return dienstP;
}

/// Startet den Dienst (ohne Profil bleibt er still) und liefert ihn mit gefüllter Ansicht, bevor etwas gezeichnet wird.
export async function bereit(): Promise<FreundeDienst> {
  const d = await dienst();
  freunde.laeuft = (await d.starten()) === 'ok';
  freunde.ansicht = d.ansicht();
  plakette.n = freunde.ansicht.zaehler.summe;
  return d;
}

/// Name oder Farbe des Profils wurden geändert.
export async function profilGeaendert(): Promise<void> { if (dienstP) await (await dienstP).kontoNeuLesen(); }
