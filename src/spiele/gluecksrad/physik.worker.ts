// SPDX-License-Identifier: MPL-2.0
// Rechnet die Radbahn abseits des Oberflächen-Threads (auf schwachen Handys kostet die Rechnung sonst ein ausgelassenes Bild).
import { simuliere } from './physik';

self.onmessage = (e: MessageEvent<{ id: number; felder: number; start: number; omega0: number; zungeStart: number }>) => {
  const { id, felder, start, omega0, zungeStart } = e.data;
  const b = simuliere(felder, start, omega0, zungeStart);
  (self as unknown as Worker).postMessage({ id, bahn: b }, [b.winkel.buffer, b.zunge.buffer]);
};
