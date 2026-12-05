// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Relay-Liste: nur wss:// (ws:// nur für den eigenen Rechner), keine Zugangsdaten; Standard unverbunden. MPL-2.0
import { describe, expect, it } from 'vitest';
import { STANDARD_RELAYS } from '../src/netz/nostr';
import { relaysLesen, relaysPruefen, relaysSchreiben } from '../src/netz/relays';

describe('Relay-Liste', () => {
  it('prüft Adressen', () => {
    expect(relaysPruefen(['wss://relay.example/', ' wss://relay.example ', 'ws://127.0.0.1:7777'])).toEqual({ ok: true, relays: ['wss://relay.example', 'ws://127.0.0.1:7777'] });
    expect(relaysPruefen(['ws://relay.example'])).toMatchObject({ ok: false, grund: 'unsicher' });
    expect(relaysPruefen(['https://relay.example'])).toMatchObject({ ok: false, grund: 'ungueltig' });
    expect(relaysPruefen(['wss://nutzer:pw@relay.example'])).toMatchObject({ ok: false, grund: 'ungueltig' });
    expect(relaysPruefen(['kaputt'])).toMatchObject({ ok: false, grund: 'ungueltig' });
    expect(relaysPruefen(['', '  '])).toMatchObject({ ok: false, grund: 'leer' });
    expect(relaysPruefen(Array.from({ length: 7 }, (_, i) => `wss://r${i}.example`))).toMatchObject({ ok: false, grund: 'zu-viele' });
  });
  it('Standard ohne Verbindung; eigene Liste wird gespeichert und zurückgesetzt', async () => {
    expect(await relaysLesen()).toEqual({ relays: [...STANDARD_RELAYS], eigene: false });
    await relaysSchreiben(['ws://127.0.0.1:1']);
    expect(await relaysLesen()).toEqual({ relays: ['ws://127.0.0.1:1'], eigene: true });
    await relaysSchreiben(null);
    expect((await relaysLesen()).eigene).toBe(false);
  });
});
