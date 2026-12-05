// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – spielt erfundene, signierte Ergebnisse (tests/saat.test.ts) in das LOKALE Relay (127.0.0.1) für die Browser-Prüfung.
// Aufruf: node proben/saat-relay.mjs <datei.json> <port>. Weigert sich bei jedem anderen Ziel (Beschluss 02.11.).
import { readFileSync } from 'node:fs';
import { WebSocket } from '../node_modules/ws/wrapper.mjs';
const [datei, port] = [process.argv[2], Number(process.argv[3] ?? 7788)];
const url = `ws://127.0.0.1:${port}`;
if (new URL(url).hostname !== '127.0.0.1') throw new Error('nur lokal');
const { ereignisse } = JSON.parse(readFileSync(datei, 'utf8'));
const ws = new WebSocket(url);
ws.on('open', () => { for (const e of ereignisse) ws.send(JSON.stringify(['EVENT', e])); setTimeout(() => { ws.close(); console.log(ereignisse.length, 'Ereignisse'); }, 800); });
