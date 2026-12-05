// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Dame-Computer im eigenen Thread, damit das Brett beim Nachdenken nie stockt. MPL-2.0
import { waehle } from './ki';
import { Strom } from '../../kern/zufall';
import type { DameZustand } from './regeln';

self.onmessage = (e: MessageEvent<{ zustand: DameZustand; stufe: number; id: number }>) => {
  const { zustand, stufe, id } = e.data;
  self.postMessage({ id, zug: waehle(zustand, stufe, Strom.frisch()) });
};
