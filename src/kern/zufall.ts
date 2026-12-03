// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Zufall (Beschluss 03.12.): Quelle ist der Krypto-Zufall des Browsers. Mit mehreren Geräten legt jedes erst einen
// Fingerabdruck seines Beitrags fest (Commit), dann decken alle auf; der gemeinsame Samen entsteht aus allen Beiträgen. Aus dem Samen
// liefert ein Strom (SHA-256 mit Zähler) Zahlen ohne Schieflage (Rückweisungsverfahren). Sensoren sind nie Quelle. MPL-2.0
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

export function zufallsBytes(n = 32): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

/// Fingerabdruck eines Beitrags, gebunden an den Zusammenhang (Raum, Partie, Wurfnummer), damit er nicht wiederverwendbar ist.
export const festlegen = (beitrag: Uint8Array, zusammenhang: string): string =>
  bytesToHex(sha256(concatBytes(utf8ToBytes(zusammenhang), beitrag)));

export const passt = (beitrag: Uint8Array, zusammenhang: string, fingerabdruck: string): boolean =>
  festlegen(beitrag, zusammenhang) === fingerabdruck;

/// Gemeinsamer Samen aus allen Beiträgen, geordnet nach Spieler-Kennung (Reihenfolge des Eintreffens spielt keine Rolle).
export function gemeinsamerSamen(beitraege: Record<string, Uint8Array>, zusammenhang: string): Uint8Array {
  const teile = Object.keys(beitraege).sort().flatMap((k) => [utf8ToBytes(k), beitraege[k]!]);
  return sha256(concatBytes(utf8ToBytes(zusammenhang), ...teile));
}

/// Deterministischer Strom aus einem Samen: gleicher Samen → gleiche Zahlen auf jedem Gerät.
export class Strom {
  private zaehler = 0;
  private puffer = new Uint8Array(0);
  private pos = 0;
  constructor(private readonly samen: Uint8Array) {
    if (samen.length < 16) throw new Error('Samen zu kurz');
  }
  static ausText(hex: string): Strom { return new Strom(hexToBytes(hex)); }
  static frisch(): Strom { return new Strom(zufallsBytes(32)); }

  private wort(): number {
    if (this.pos + 4 > this.puffer.length) {
      const z = new Uint8Array(4);
      new DataView(z.buffer).setUint32(0, this.zaehler++);
      this.puffer = sha256(concatBytes(this.samen, z));
      this.pos = 0;
    }
    const v = new DataView(this.puffer.buffer, this.puffer.byteOffset + this.pos, 4).getUint32(0);
    this.pos += 4;
    return v;
  }

  /// Ganze Zahl in [0, n), jede gleich wahrscheinlich.
  zahl(n: number): number {
    if (!Number.isInteger(n) || n < 1 || n > 0x100000000) throw new Error('Bereich ungültig');
    const grenze = Math.floor(0x100000000 / n) * n;
    let v: number;
    do v = this.wort(); while (v >= grenze);
    return v % n;
  }
  wuerfel(seiten = 6): number { return this.zahl(seiten) + 1; }
  /// Kommazahl in [0, 1) mit 32 Bit Auflösung (für Zeiten und Positionen, nicht für Spielentscheidungen mit Gewicht).
  bruch(): number { return this.wort() / 0x100000000; }
  mische<T>(liste: readonly T[]): T[] {
    const a = liste.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.zahl(i + 1);
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  }
}
