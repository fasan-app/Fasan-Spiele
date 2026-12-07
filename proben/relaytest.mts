// SPDX-License-Identifier: MPL-2.0
// Einmaliger Relay-Test (Freigabe Nutzer 07.12. 14:31, nur dafür): schreibt zwei verschlüsselte Testereignisse mit Wegwerf-Schlüsseln
// und erfundenem Inhalt auf die Standard-Relays, liest sie zurück und prüft den Ausfall eines Relays. Nichts Echtes, kein Konto.
import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { randomBytes } from '@noble/hashes/utils.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { schnorr } from '@noble/curves/secp256k1.js';
import { erstelle, RelayPool, STANDARD_RELAYS } from '../src/netz/nostr';

const priv = bytesToHex(schnorr.utils.randomSecretKey());
const zeit = (): number => Math.floor(Date.now() / 1000);
function ereignis(n: number) {
  const nonce = randomBytes(12), k = randomBytes(32); // Schlüssel wird nie gespeichert: niemand kann den Inhalt lesen
  const ct = chacha20poly1305(k, nonce).encrypt(utf8ToBytes(`erfundener Test ${n}`));
  return erstelle(priv, { kind: 4078, tags: [['t', 'fasan-relaytest-' + bytesToHex(randomBytes(6))]], content: bytesToHex(new Uint8Array([...nonce, ...ct])), created_at: zeit() });
}
async function lies(urls: readonly string[], id: string, ms = 8000): Promise<string[]> {
  const pool = new RelayPool(urls);
  const da: string[] = [];
  await new Promise<void>((fertig) => {
    const t = setTimeout(fertig, ms);
    pool.abonnieren([{ ids: [id] }], { ereignis: (_e, r) => { da.push(r); }, eose: () => { clearTimeout(t); setTimeout(fertig, 500); } });
  });
  pool.schliessen?.();
  return [...new Set(da)];
}

const e1 = ereignis(1);
const pool = new RelayPool(STANDARD_RELAYS);
const t0 = Date.now();
const r1 = await pool.senden(e1);
console.log('Schreiben je Relay:', r1.je.map((j) => `${j.relay} ok=${j.ok} ${j.nachricht.slice(0, 60)}`), `${Date.now() - t0} ms`);
pool.schliessen?.();
await new Promise((r) => setTimeout(r, 1500));
console.log('Zurückgelesen von:', await lies(STANDARD_RELAYS, e1.id));

const e2 = ereignis(2);
const mitAusfall = ['wss://relay-gibt-es-nicht.invalid', ...STANDARD_RELAYS];
const p2 = new RelayPool(mitAusfall, { okFrist: 6000, verbindeFrist: 4000 });
const r2 = await p2.senden(e2);
console.log('Mit totem Relay: ok=', r2.ok, r2.je.map((j) => `${j.relay.slice(6, 30)}=${j.ok}`));
p2.schliessen?.();
console.log('Gelesen (nur lebende, Quelle 1 tot):', await lies(mitAusfall, e2.id));
process.exit(0);
