// SPDX-License-Identifier: MPL-2.0
// Rechnet die Radbahn abseits des Oberflächen-Threads (auf schwachen Handys kostet die Suche sonst ein ausgelassenes Bild).
import { bahnZu } from './physik';

self.onmessage = (e: MessageEvent<{ id: number; felder: number; ziel: number; start: number; wunsch: number }>) => {
  const { id, felder, ziel, start, wunsch } = e.data;
  const b = bahnZu(felder, ziel, start, wunsch);
  (self as unknown as Worker).postMessage({ id, bahn: b }, [b.winkel.buffer, b.zunge.buffer]);
};
