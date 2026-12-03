// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Phase 0: Versuch „Karten kryptografisch mischen“ (Barnett-Smart-Art: ElGamal auf ristretto255).
// Jeder Spieler mischt und maskiert neu; Karten werden mit Entschlüsselungsanteilen aller aufgedeckt, jeder Anteil mit
// Chaum-Pedersen-Beweis. NICHT enthalten: Beweis, dass ein Mischen korrekt war (Bayer-Groth) – siehe STAND.md. MPL-2.0
import { ristretto255 } from '@noble/curves/ed25519.js';
import { sha512 } from '@noble/hashes/sha2.js';

const P = ristretto255.Point;
const G = P.BASE;
const N = P.Fn.ORDER;

const rnd = () => {
  const b = new Uint8Array(64);
  crypto.getRandomValues(b);
  let x = 0n;
  for (const v of b) x = (x << 8n) | BigInt(v);
  return (x % (N - 1n)) + 1n;
};
// Zufallszahl < n ohne Schieflage (Rückweisung) für das Mischen der Reihenfolge
const randIndex = (n) => {
  const lim = Math.floor(0x100000000 / n) * n;
  const u = new Uint32Array(1);
  do crypto.getRandomValues(u); while (u[0] >= lim);
  return u[0] % n;
};
const enc = (...parts) => {
  const all = parts.map((p) => (typeof p === 'bigint' ? new TextEncoder().encode(p.toString(16)) : p.toBytes()));
  const len = all.reduce((a, x) => a + x.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const a of all) { out.set(a, o); o += a.length; }
  return out;
};
const hashScalar = (...parts) => {
  let x = 0n;
  for (const v of sha512(enc(...parts))) x = (x << 8n) | BigInt(v);
  return x % N;
};

export const stats = { mul: 0 };
const mul = (pt, k) => { stats.mul++; return pt.multiply(k); };

export function cards(n = 52) {
  return Array.from({ length: n }, (_, i) => mul(G, BigInt(i + 1)));
}

export function keygen() {
  const x = rnd();
  const X = mul(G, x);
  // Schnorr-Beweis, dass der Spieler x kennt (gegen Schlüssel-Tricks)
  const k = rnd();
  const A = mul(G, k);
  const e = hashScalar(X, A);
  return { x, X, proof: { A, s: (k + e * x) % N } };
}
export function verifyKey(X, { A, s }) {
  return mul(G, s).equals(A.add(mul(X, hashScalar(X, A))));
}

export function mask(M, H) {
  const r = rnd();
  return [mul(G, r), M.add(mul(H, r))];
}

export function shuffle(deck, H) {
  const d = deck.slice();
  for (let i = d.length - 1; i > 0; i--) {
    const j = randIndex(i + 1);
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d.map(([c1, c2]) => {
    const r = rnd();
    return [c1.add(mul(G, r)), c2.add(mul(H, r))];
  });
}

// Entschlüsselungsanteil mit Beweis: log_G X = log_C1 D
export function share(x, X, c1) {
  const D = mul(c1, x);
  const k = rnd();
  const A = mul(G, k);
  const B = mul(c1, k);
  const e = hashScalar(X, c1, D, A, B);
  return { D, A, B, s: (k + e * x) % N };
}
export function verifyShare(X, c1, { D, A, B, s }) {
  const e = hashScalar(X, c1, D, A, B);
  return mul(G, s).equals(A.add(mul(X, e))) && mul(c1, s).equals(B.add(mul(D, e)));
}

export function open(card, shares, table) {
  let m = card[1];
  for (const sh of shares) m = m.subtract(sh.D);
  return table.findIndex((t) => t.equals(m));
}

/// Eine ganze Runde: Spieler erzeugen Schlüssel, jeder mischt einmal, jeder bekommt `hand` Karten (Anteile aller anderen, geprüft).
export function partie({ players = 4, n = 52, hand = 5, now = () => performance.now() } = {}) {
  stats.mul = 0;
  const t = {};
  let t0 = now();
  const table = cards(n);
  const keys = Array.from({ length: players }, keygen);
  for (const k of keys) if (!verifyKey(k.X, k.proof)) throw new Error('Schlüsselbeweis falsch');
  const H = keys.reduce((a, k) => a.add(k.X), P.ZERO);
  let deck = table.map((M) => mask(M, H));
  t.vorbereitung = now() - t0;

  const mischen = [];
  for (let p = 0; p < players; p++) {
    t0 = now();
    deck = shuffle(deck, H);
    mischen.push(now() - t0);
  }
  t.mischenJeSpieler = mischen;

  t0 = now();
  const muls0 = stats.mul;
  const hands = [];
  let pos = 0;
  for (let p = 0; p < players; p++) {
    const mine = [];
    for (let c = 0; c < hand; c++, pos++) {
      const card = deck[pos];
      const shares = keys.map((k) => share(k.x, k.X, card[0]));
      shares.forEach((s, i) => { if (!verifyShare(keys[i].X, card[0], s)) throw new Error('Anteil falsch'); });
      mine.push(open(card, shares, table));
    }
    hands.push(mine);
  }
  t.austeilen = now() - t0;
  t.austeilenMul = stats.mul - muls0;

  const all = hands.flat();
  if (new Set(all).size !== all.length || all.some((i) => i < 0)) throw new Error('Karten doppelt oder unbekannt');
  // Kosten einer Multiplikation (für Hochrechnungen)
  t0 = now();
  for (let i = 0; i < 50; i++) mul(G, rnd()).toBytes();
  t.mulMs = (now() - t0) / 50;
  t.multiplikationen = stats.mul;
  return { t, hands };
}
