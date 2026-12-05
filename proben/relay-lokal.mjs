// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – lokales Nostr-Relay (NIP-01) NUR für Browser-Prüfungen, lauscht ausschließlich auf 127.0.0.1.
// Speichert normale Ereignisse, ersetzt adressierbare (30000–39999), verteilt ephemere (20000–29999) ohne zu speichern.
// Aufruf: node proben/relay-lokal.mjs [port]   (Beschluss 02.11.: Prüfungen sprechen nie mit Relays im Internet)
import { WebSocketServer } from '../node_modules/ws/wrapper.mjs';
const port = Number(process.argv[2] ?? 7777);
const wss = new WebSocketServer({ host: '127.0.0.1', port });
const gespeichert = [], subs = new Map();
const tagWert = (e, n) => e.tags.find((t) => t[0] === n)?.[1];
const passt = (f, e) => (!f.ids || f.ids.includes(e.id)) && (!f.authors || f.authors.includes(e.pubkey)) && (!f.kinds || f.kinds.includes(e.kind))
  && (f.since == null || e.created_at >= f.since) && (f.until == null || e.created_at <= f.until)
  && Object.entries(f).every(([k, v]) => !k.startsWith('#') || e.tags.some((t) => t[0] === k.slice(1) && v.includes(t[1])));
wss.on('connection', (ws) => {
  subs.set(ws, new Map());
  ws.on('close', () => subs.delete(ws));
  ws.on('message', (d) => {
    let m; try { m = JSON.parse(String(d)); } catch { return; }
    if (m[0] === 'EVENT') {
      const e = m[1];
      let neu = true;
      if (e.kind >= 20000 && e.kind < 30000) { /* ephemer */ }
      else if (gespeichert.some((x) => x.id === e.id)) neu = false;
      else {
        const adr = e.kind >= 30000 && e.kind < 40000;
        const i = adr ? gespeichert.findIndex((x) => x.kind === e.kind && x.pubkey === e.pubkey && tagWert(x, 'd') === tagWert(e, 'd')) : -1;
        if (i >= 0) { if (gespeichert[i].created_at > e.created_at) neu = false; else gespeichert[i] = e; } else gespeichert.push(e);
      }
      ws.send(JSON.stringify(['OK', e.id, true, neu ? '' : 'duplicate: already have this event']));
      if (neu) for (const [s, ss] of subs) for (const [id, fs] of ss) if (fs.some((f) => passt(f, e))) s.send(JSON.stringify(['EVENT', id, e]));
    } else if (m[0] === 'REQ') {
      const fs = m.slice(2); subs.get(ws).set(m[1], fs);
      for (const e of gespeichert) if (fs.some((f) => passt(f, e))) ws.send(JSON.stringify(['EVENT', m[1], e]));
      ws.send(JSON.stringify(['EOSE', m[1]]));
    } else if (m[0] === 'CLOSE') subs.get(ws)?.delete(m[1]);
  });
});
wss.on('listening', () => console.log(`relay lokal auf ws://127.0.0.1:${port}`));
