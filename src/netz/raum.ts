// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Raum: ein gemeinsamer Zufallsschlüssel K (32 Bytes) je Raum, wie der Gruppenschlüssel in Split (GroupSecret).
// Der Einladungslink trägt K nur im Teil nach „#“: Browser schicken ihn nie an einen Server (RFC 3986 §3.5), GitHub Pages sieht
// nur /Fasan-Spiele/. Wer den Link hat, ist im Raum (wie Splits „offener Link“, Beschluss 04.11.).
//
// Abgeleitet aus K (jeweils SHA-256 mit eigener Vorsilbe, damit kein Wert einen anderen verrät):
// - Kennung (Tag „t“ der Ereignisse, 16 Bytes): Relays sehen sie, können aus ihr aber K nicht berechnen.
// - Inhaltsschlüssel für ChaCha20-Poly1305.
// - Raum-Schlüsselpaar je Konto: HMAC(Kontoschlüssel, K). Damit signiert jedes Gerät eines Kontos im Raum mit demselben Schlüssel,
//   aber für Relays ist er in jedem Raum ein anderer und nicht mit dem Konto verknüpfbar. Die Verbindung Raum-Schlüssel → Konto
//   steht nur verschlüsselt in der Begrüßung, mit Signatur des Kontos (Bindung). MPL-2.0
import { schnorr, secp256k1 } from '@noble/curves/secp256k1.js';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { ausBase64url, base64url, zufall } from './verschluesselung';
import { STANDARD_RELAYS, STANDARD_RELAYS_V1 } from './nostr';

export interface Raum {
  schluessel: Uint8Array; // K
  tag: string; // 32 Hex-Zeichen
  inhalt: Uint8Array; // Inhaltsschlüssel
  relays: string[];
  /// Spiel, zu dem eingeladen wurde (Vorschlag, nicht bindend)
  spiel: string;
}

const mit = (vorsilbe: string, k: Uint8Array) => sha256(concatBytes(utf8ToBytes(vorsilbe), k));

export function raumAusSchluessel(k: Uint8Array, spiel: string, relays: readonly string[] = STANDARD_RELAYS): Raum {
  if (k.length !== 32) throw new Error('Raumschlüssel muss 32 Bytes haben');
  return { schluessel: k, tag: bytesToHex(mit('fasan-spiele/raum/v1', k).subarray(0, 16)), inhalt: mit('fasan-spiele/inhalt/v1', k), relays: [...relays], spiel };
}

export const neuerRaum = (spiel: string, relays: readonly string[] = STANDARD_RELAYS): Raum => raumAusSchluessel(zufall(32), spiel, relays);

// ---- Einladung ----

export const EINLADUNG_BASIS = 'https://fasan-app.github.io/Fasan-Spiele/';
const gleicheListe = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

function text(b: number[], s: string): void {
  let u: Uint8Array = utf8ToBytes(s);
  if (u.length > 100) { let e = 100; while (e > 0 && (u[e]! & 0xc0) === 0x80) e--; u = u.subarray(0, e); }
  b.push(u.length, ...u);
}

/// Kurzer Code (Bytes wie Split Invite v2): Version, Merker, K, Spiel, Relays nur wenn nicht Standard, 3 Bytes Prüfsumme gegen
/// abgeschnittene Links (Messenger kürzen lange Links, Split 05.11.). Rund 60 Zeichen mit Standard-Relays.
export function einladungsCode(r: Raum): string {
  const b: number[] = [2]; // Version 2: „Standard“ heißt STANDARD_RELAYS (Version 1: STANDARD_RELAYS_V1); ältere Apps lehnen Version 2 offen ab
  const standard = gleicheListe(r.relays, STANDARD_RELAYS);
  b.push(standard ? 0 : 1, ...r.schluessel);
  text(b, r.spiel);
  if (!standard) { b.push(Math.min(r.relays.length, 255)); for (const u of r.relays.slice(0, 255)) text(b, u); }
  const k = Uint8Array.from(b);
  return base64url(concatBytes(k, sha256(k).subarray(0, 3)));
}

export const einladungsLink = (r: Raum, basis = EINLADUNG_BASIS): string => `${basis}#/raum/${einladungsCode(r)}`;

export type EinladungsProblem = 'leer' | 'abgeschnitten' | 'ungueltig';

/// Liest Link oder Code. „abgeschnitten“: Prüfsumme passt nicht oder Daten enden zu früh (Link beim Kopieren gekürzt).
export function einladungLesen(eingabe: string): { raum: Raum } | { problem: EinladungsProblem } {
  const s = eingabe.replace(/%23/g, '#').trim();
  if (!s) return { problem: 'leer' };
  const m = /#\/raum\/([A-Za-z0-9_-]+)/.exec(s) ?? /^([A-Za-z0-9_-]+)$/.exec(s);
  if (!m) return { problem: 'ungueltig' };
  let d: Uint8Array;
  try { d = ausBase64url(m[1]!); } catch { return { problem: 'ungueltig' }; }
  if (d.length < 1) return { problem: 'ungueltig' };
  if (d[0] !== 1 && d[0] !== 2) return { problem: 'ungueltig' };
  if (d.length < 1 + 1 + 32 + 1 + 3) return { problem: 'abgeschnitten' };
  const k = d.subarray(0, d.length - 3);
  if (bytesToHex(sha256(k).subarray(0, 3)) !== bytesToHex(d.subarray(d.length - 3))) return { problem: 'abgeschnitten' };
  try {
    let i = 2;
    const K = k.slice(i, i + 32); i += 32;
    const lies = () => { const n = k[i++]!; if (i + n > k.length) throw new Error(); const t = new TextDecoder('utf-8', { fatal: true }).decode(k.subarray(i, i + n)); i += n; return t; };
    const spiel = lies();
    let relays: string[] = [...(d[0] === 1 ? STANDARD_RELAYS_V1 : STANDARD_RELAYS)];
    if (k[1]! & 1) { const n = k[i++]!; relays = []; for (let j = 0; j < n; j++) relays.push(lies()); }
    if (i !== k.length || !/^[a-z0-9-]{1,40}$/.test(spiel) || relays.some((u) => !/^wss?:\/\//.test(u))) return { problem: 'ungueltig' };
    return { raum: raumAusSchluessel(K, spiel, relays) };
  } catch {
    return { problem: 'ungueltig' };
  }
}

// ---- Schlüssel im Raum ----

export interface Paar { priv: string; pub: string }

/// Raum-Schlüsselpaar eines Kontos: gleich auf allen Geräten des Kontos, in jedem Raum ein anderes.
export function raumPaar(kontoPriv: string, r: Raum): Paar {
  for (let z = 0; ; z++) {
    const sk = hmac(sha256, hexToBytes(kontoPriv), concatBytes(utf8ToBytes('fasan-spiele/raumkonto/v1'), r.schluessel, Uint8Array.of(z)));
    if (secp256k1.utils.isValidSecretKey(sk)) return { priv: bytesToHex(sk), pub: bytesToHex(schnorr.getPublicKey(sk)) };
  }
}

const bindungsText = (r: Pick<Raum, 'tag'>, raumPub: string) => sha256(utf8ToBytes(`fasan-spiele/bindung/v1:${r.tag}:${raumPub}`));

/// Das Konto bestätigt: „Dieser Raum-Schlüssel gehört mir.“ Nur im verschlüsselten Inhalt, nie offen.
export const bindung = (kontoPriv: string, r: Raum, raumPub: string): string =>
  bytesToHex(schnorr.sign(bindungsText(r, raumPub), hexToBytes(kontoPriv)));

export function bindungPasst(kontoPub: string, r: Pick<Raum, 'tag'>, raumPub: string, sig: string): boolean {
  try { return schnorr.verify(hexToBytes(sig), bindungsText(r, raumPub), hexToBytes(kontoPub)); } catch { return false; }
}

/// Zusatzdaten für die Verschlüsselung: bindet Inhalt an Raum und Absender (ein fremdes Mitglied kann einen Geheimtext nicht als
/// eigenen wiederverwenden).
export const raumAad = (r: Raum, pubkey: string): string => `fasan-spiele/raum/v1:${r.tag}:${pubkey}`;

/// Beitrag eines Kontos zu einem Wurf: aus dem Raum-Schlüssel abgeleitet, damit alle Geräte eines Kontos denselben Beitrag
/// festlegen (zwei verschiedene Festlegungen desselben Spielers wären sonst ein Hebel zum Schummeln). Für alle anderen
/// unvorhersehbar, solange der Raum-Schlüssel geheim ist.
export const wurfBeitrag = (raumPriv: string, zusammenhang: string): Uint8Array =>
  hmac(sha256, hexToBytes(raumPriv), utf8ToBytes(`fasan-spiele/beitrag/v1:${zusammenhang}`));
