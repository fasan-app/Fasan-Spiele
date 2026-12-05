// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freundesystem: Geschenkumschlag nach dem Muster von NIP-17/NIP-59 (nips/17.md, nips/59.md), eigene Ereignisarten.
//   Rumpf (unsigniert, JSON)  →  Siegel 7481: vom Absender signiert, Inhalt = NIP-44(Rumpf, Absender↔Empfänger)
//                              →  Umschlag 7480: von einem Wegwerfschlüssel signiert, Inhalt = NIP-44(Siegel, Wegwerf↔Empfänger),
//                                 einziger Tag ist p = Empfänger; created_at bis zwei Stunden in die Vergangenheit gestreut.
// Das Relay sieht nur: Empfänger, ungefähre Zeit, Größe (NIP-44-Polsterung). Nicht: Absender, Art, Inhalt. Das Siegel trägt die
// Signatur des Absenders und dient zugleich als Beweis in einer Meldung (meldung.ts): der Empfänger kann es samt Paarschlüssel
// vorlegen, ohne dass der Absender es abstreiten kann (die Nachricht allein, unsigniert, wäre abstreitbar). MPL-2.0
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { erstelle, gueltig, tagWert, type Ereignis } from '../netz/nostr';
import { konversationsSchluessel, nip44Entschluesseln, nip44Verschluesseln, zufall } from '../netz/verschluesselung';
import { ARTEN, GRENZEN, REAKTIONEN, KIND_SIEGEL, KIND_UMSCHLAG, type Art, type Pub, type Rumpf } from './typen';
import { anzeigeName, chatText } from './text';
import { FARBEN } from '../konto/konto';
import { relaysPruefen } from '../netz/relays';

const HEX64 = /^[0-9a-f]{64}$/, HEX16 = /^[0-9a-f]{16}$/;

export const neueKennung = (): string => bytesToHex(zufall(8));

function wegwerfSchluessel(): string {
  for (;;) { const k = zufall(32); if (secp256k1.utils.isValidSecretKey(k)) return bytesToHex(k); }
}

export interface Gepackt { umschlag: Ereignis; siegel: Ereignis }

/// `streuen` nur für Tests abschaltbar (feste Zeit).
export function einpacken(priv: string, an: Pub, rumpf: Rumpf, jetzt: number, streuen = true): Gepackt {
  const inhalt = JSON.stringify(rumpf);
  const siegel = erstelle(priv, { kind: KIND_SIEGEL, tags: [], content: nip44Verschluesseln(inhalt, konversationsSchluessel(priv, an)), created_at: jetzt });
  const weg = wegwerfSchluessel();
  const zeit = streuen ? jetzt - Math.floor((zufall(2).reduce((a, b) => a * 256 + b, 0) / 65536) * 7200) : jetzt;
  const umschlag = erstelle(weg, { kind: KIND_UMSCHLAG, tags: [['p', an]], content: nip44Verschluesseln(JSON.stringify(siegel), konversationsSchluessel(weg, an)), created_at: zeit });
  return { umschlag, siegel };
}

export interface Ausgepackt { von: Pub; rumpf: Rumpf; siegel: Ereignis }

/// Prüft und rundet den Rumpf; null bei allem, was nicht stimmt (nie werfen: Relays dürfen alles schicken).
export function rumpfPruefen(x: unknown, ich: Pub): Rumpf | null {
  if (!x || typeof x !== 'object') return null;
  const r = x as Record<string, unknown>;
  if (r.v !== 1 || !ARTEN.includes(r.typ as Art) || typeof r.id !== 'string' || !HEX16.test(r.id) || r.an !== ich) return null;
  if (typeof r.t !== 'number' || !Number.isFinite(r.t) || r.t < 0) return null;
  const o: Rumpf = { v: 1, typ: r.typ as Art, id: r.id, an: ich, t: Math.floor(r.t) };
  const ref = (v: unknown) => (typeof v === 'string' && HEX16.test(v) ? v : null);
  switch (o.typ) {
    case 'anfrage': case 'annahme': {
      if (typeof r.name !== 'string') return null;
      o.name = anzeigeName(r.name);
      o.farbe = Number.isInteger(r.farbe) && (r.farbe as number) >= 0 && (r.farbe as number) < FARBEN ? (r.farbe as number) : 0;
      const rl = Array.isArray(r.relays) ? r.relays.filter((u): u is string => typeof u === 'string').slice(0, GRENZEN.relaysMax) : [];
      const p = rl.length ? relaysPruefen(rl) : null;
      o.relays = p?.ok ? p.relays : [];
      if (o.typ === 'annahme') { const f = ref(r.ref); if (!f) return null; o.ref = f; }
      return o;
    }
    case 'zurueck': { const f = ref(r.ref); if (!f) return null; o.ref = f; return o; }
    case 'ende': return o;
    case 'nachricht': { const s = chatText(r.text); if (!s) return null; o.text = s; return o; }
    case 'reaktion': { if (typeof r.code !== 'string' || !(REAKTIONEN as readonly string[]).includes(r.code)) return null; o.code = r.code; return o; }
    case 'einladung': {
      if (typeof r.spiel !== 'string' || !/^[a-z0-9-]{1,40}$/.test(r.spiel) || typeof r.raum !== 'string' || !/^[A-Za-z0-9_-]{20,400}$/.test(r.raum)) return null;
      o.spiel = r.spiel; o.raum = r.raum;
      o.gueltig = typeof r.gueltig === 'number' && r.gueltig > 0 ? Math.min(Math.floor(r.gueltig), GRENZEN.einladungGueltig) : GRENZEN.einladungGueltig;
      return o;
    }
    case 'gesehen': { if (typeof r.zuletzt !== 'number' || !Number.isFinite(r.zuletzt) || r.zuletzt < 0) return null; o.zuletzt = Math.floor(r.zuletzt); return o; }
  }
}

/// Öffnet einen Umschlag für `priv` (Konto `ich`). null, wenn er nicht für mich ist, kaputt, zu groß oder gefälscht.
export function auspacken(priv: string, ich: Pub, e: unknown): Ausgepackt | null {
  try {
    if (!gueltig(e) || e.kind !== KIND_UMSCHLAG || e.content.length > GRENZEN.umschlagMax) return null;
    if (tagWert(e, 'p') !== ich || e.tags.length !== 1) return null;
    const siegel: unknown = JSON.parse(nip44Entschluesseln(e.content, konversationsSchluessel(priv, e.pubkey)));
    if (!gueltig(siegel) || siegel.kind !== KIND_SIEGEL || !HEX64.test(siegel.pubkey)) return null;
    const rumpf = rumpfPruefen(JSON.parse(nip44Entschluesseln(siegel.content, konversationsSchluessel(priv, siegel.pubkey))), ich);
    return rumpf ? { von: siegel.pubkey, rumpf, siegel } : null;
  } catch {
    return null;
  }
}
