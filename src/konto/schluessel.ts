// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Konto wie Fasan Split (NIP-06): 12 Wörter (BIP-39, englische Liste) → Samen → BIP-32-Pfad m/44'/1237'/0'/0/0 →
// secp256k1-Schlüssel, öffentlicher Schlüssel als x-Koordinate (BIP-340). Gleiche Wörter ergeben in Split und hier denselben Schlüssel;
// abgesichert durch den Testvektor aus nips/06.md, den auch Split prüft (test/group_test.dart). MPL-2.0
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { HDKey } from '@scure/bip32';
import { schnorr } from '@noble/curves/secp256k1.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

export interface Schluessel { priv: string; pub: string }

const ordne = (w: string) => w.trim().toLowerCase().split(/\s+/).join(' ');

export const neueWoerter = (): string => generateMnemonic(wordlist, 128);
export const woerterGueltig = (w: string): boolean => validateMnemonic(ordne(w), wordlist);

export function ausWoertern(w: string, konto = 0): Schluessel {
  const words = ordne(w);
  if (!validateMnemonic(words, wordlist)) throw new Error('Die Wörter passen nicht zusammen.');
  const k = HDKey.fromMasterSeed(mnemonicToSeedSync(words)).derive(`m/44'/1237'/${konto}'/0/0`);
  if (!k.privateKey) throw new Error('Kein Schlüssel ableitbar');
  return ausPrivat(bytesToHex(k.privateKey));
}

export const ausPrivat = (priv: string): Schluessel => ({ priv, pub: bytesToHex(schnorr.getPublicKey(hexToBytes(priv))) });
