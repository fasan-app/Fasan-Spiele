// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Netz für die Oberfläche: ein Dienst (netz/dienst.ts) je Seite, Konto und Relays als Svelte-Zustand. Es verbindet
// sich nichts, bevor eine Online-Funktion benutzt wird: Der Dienst liest beim Erzeugen nur den Tresor im Gerät. Beim Raum-Erstellen
// und Beitreten wartet nichts auf das Netz (imHintergrund). Die Relay-Liste ist Konfiguration (netz/relays.ts). MPL-2.0
import { NetzDienst, type KontoStatus, type RaumInfo } from '../../netz/dienst';
import { RaumSicht, type SichtOptionen } from '../../netz/sicht';
import { relaysFuerRaum } from '../../netz/relaywahl';
import { relaysLesen, relaysPruefen, relaysSchreiben, type RelayProblem } from '../../netz/relays';
import type { Regeln } from '../../kern/regeln';
import type { Varianten } from '../../kern/varianten';
import { einst } from '../einstellungen.svelte';

export const netz = $state<{ konto: KontoStatus | null; relays: string[]; eigeneRelays: boolean }>({ konto: null, relays: [], eigeneRelays: false });

let dienstP: Promise<NetzDienst> | null = null;

/// Der Dienst dieser Seite (einmal erzeugt). Keine Verbindung beim Erzeugen.
export function dienst(): Promise<NetzDienst> {
  dienstP ??= (async () => {
    const r = await relaysLesen();
    netz.relays = r.relays; netz.eigeneRelays = r.eigene;
    const d = new NetzDienst({ relays: r.relays, relaysFuerRaum: async () => (netz.eigeneRelays ? [...netz.relays] : relaysFuerRaum()), imHintergrund: true, basis: location.origin + import.meta.env.BASE_URL, oeffentlich: () => einst.ergebnisseTeilen,
      // nur Browser-Prüfung: `window.__fasanNetz.ersatz` ersetzt die Ersatz-Relays (sonst Standard)
      ersatzRelays: (globalThis as unknown as { __fasanNetz?: { ersatz?: string[] } }).__fasanNetz?.ersatz });
    netz.konto = await d.kontoStatus();
    return d;
  })();
  return dienstP;
}

export async function kontoNeuLesen(): Promise<void> { netz.konto = await (await dienst()).kontoStatus(); }

/// Legt das Profil an und gibt die 12 Wörter zurück (nur zum Anzeigen; sie stehen nirgends im Klartext außer im Tresor).
export async function profilAnlegen(name: string, farbe: number): Promise<string | null> {
  const d = await dienst();
  const r = await d.kontoAnlegen(name, farbe);
  await kontoNeuLesen();
  return r.ok ? r.woerter : null;
}

export async function profilWiederherstellen(woerter: string) {
  const d = await dienst();
  const r = await d.wiederherstellen(woerter);
  await kontoNeuLesen();
  return r;
}

export async function profilAendern(name: string, farbe: number): Promise<void> {
  await (await dienst()).profilSetzen(name, farbe);
  await kontoNeuLesen();
}

export const woerterHolen = async (): Promise<string | undefined> => (await dienst()).woerter();

export async function relaysAendern(zeilen: string[] | null): Promise<{ ok: true } | { ok: false; grund: RelayProblem; zeile: string }> {
  const d = await dienst();
  if (zeilen === null) { await relaysSchreiben(null); const r = await relaysLesen(); d.relaysSetzen(r.relays); netz.relays = r.relays; netz.eigeneRelays = r.eigene; return { ok: true }; }
  const p = relaysPruefen(zeilen);
  if (!p.ok) return p;
  await relaysSchreiben(p.relays);
  d.relaysSetzen(p.relays);
  netz.relays = p.relays; netz.eigeneRelays = true;
  return { ok: true };
}

export async function raeumeVon(spielId: string): Promise<RaumInfo[]> {
  return (await (await dienst()).raeume()).filter((r) => r.spiel === spielId);
}

/// Öffnet einen Raum und liefert die Sicht (Phase, Teilnehmer, Verbindung) samt Link zum Teilen.
export async function raumOeffnen<S, Z>(tag: string, regeln: Regeln<S, Z>, o: SichtOptionen, varianten?: Varianten) {
  const d = await dienst();
  const griff = await d.partie<S, Z>(tag, regeln, varianten);
  return { sicht: new RaumSicht<S, Z>(griff, o), link: await d.link(tag) };
}

export async function raumErstellen(spielId: string) { return (await dienst()).raumErstellen(spielId); }
export async function raumBeitreten(link: string) { return (await dienst()).beitreten(link); }
export async function raumVerlassen(tag: string) { return (await dienst()).verlassen(tag); }
export async function raumInfo(tag: string): Promise<RaumInfo | undefined> { return (await (await dienst()).raeume()).find((r) => r.tag === tag); }
