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

const KANDIDATEN = ['wss://relay.nostr.band', 'wss://relay.snort.social', 'wss://offchain.pub', 'wss://nostr.mom', 'wss://nostr-pub.wellorder.net', 'wss://nostr.oxtr.dev', 'wss://relay.nostr.bg', 'wss://nostr.bitcoiner.social', 'wss://relay.nostr.net', 'wss://relay.0xchat.com'];
const e = ereignis(3);
const p = new RelayPool(KANDIDATEN, { okFrist: 8000, verbindeFrist: 6000 });
const r = await p.senden(e);
for (const j of r.je) console.log(j.ok ? 'OK  ' : 'FEHL', j.relay, j.nachricht.slice(0, 70));
p.schliessen?.();
await new Promise((x) => setTimeout(x, 1500));
const ok = r.je.filter((j) => j.ok).map((j) => j.relay);
console.log('Zurückgelesen von:', await lies(ok, e.id, 10000));
process.exit(0);
