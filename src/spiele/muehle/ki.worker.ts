// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Mühle-Computer im eigenen Thread, damit das Brett beim Nachdenken nie stockt. MPL-2.0
import { waehle } from './ki';
import { Strom } from '../../kern/zufall';
import type { MuehleZustand } from './regeln';

self.onmessage = (e: MessageEvent<{ zustand: MuehleZustand; stufe: number; id: number }>) => {
  const { zustand, stufe, id } = e.data;
  self.postMessage({ id, zug: waehle(zustand, stufe, Strom.frisch()) });
};
