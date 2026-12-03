// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Phase 0: Prüfseite für echte Geräte (Mischen, Tisch ohne Internet, Passkey). Alles läuft nur im Browser;
// die Kopplung nutzt keinen Server, der Passkey bleibt beim Passwortmanager des Geräts. MPL-2.0
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import { partie } from './mischen.js';
import * as k from './kopplung.js';
import * as pk from './passkey.js';

const $ = (id) => document.getElementById(id);
const bericht = { probe: 'proben-v1', zeit: new Date().toISOString(), browser: navigator.userAgent };
const show = () => { $('bericht').textContent = JSON.stringify(bericht, null, 1); };
const pause = () => new Promise((r) => setTimeout(r, 30));
show();

$('kopieren').onclick = () => navigator.clipboard.writeText(JSON.stringify(bericht)).then(() => ($('kopieren').textContent = 'Kopiert'));

// 1. Mischen
$('mischen').onclick = async () => {
  $('mischen').disabled = true;
  const out = {};
  for (const players of [2, 4, 6]) {
    $('mischen-aus').textContent = `Messe ${players} Spieler …`;
    await pause();
    const r = partie({ players });
    out[players] = { mischenJeSpielerMs: Math.round(r.t.mischenJeSpieler.reduce((a, b) => a + b) / players),
      austeilen5KartenMs: Math.round(r.t.austeilen), multiplikationMs: +r.t.mulMs.toFixed(3) };
  }
  bericht.mischen = out;
  $('mischen-aus').textContent = Object.entries(out).map(([p, v]) => `${p} Spieler: mischen ${v.mischenJeSpielerMs} ms je Spieler, austeilen ${v.austeilen5KartenMs} ms`).join('\n');
  $('mischen').disabled = false;
  show();
};

// 2. Tisch ohne Internet
const qr = (text, el) => { const q = qrcode(0, 'L'); q.addData(text); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };
let camStream;
async function scan() {
  const v = $('kamera');
  camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  v.srcObject = camStream; v.hidden = false; await v.play();
  const c = document.createElement('canvas'); const ctx = c.getContext('2d', { willReadFrequently: true });
  return new Promise((res) => {
    const tick = () => {
      if (v.videoWidth) {
        c.width = v.videoWidth; c.height = v.videoHeight; ctx.drawImage(v, 0, 0);
        const hit = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
        if (hit) { camStream.getTracks().forEach((t) => t.stop()); v.hidden = true; return res(hit.data); }
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}
const kandidaten = (code) => code.split('~').slice(4).map((c) => (c.includes('.local') ? 'mdns' : c[0] === 'h' ? 'ip' : 'aussen'));
async function connected(ch, pc, rolle) {
  await new Promise((r) => (ch.readyState === 'open' ? r() : (ch.onopen = r)));
  const ts = [];
  if (rolle === 'gast') { ch.onmessage = (e) => ch.send(e.data); }
  else {
    for (let i = 0; i < 30; i++) {
      const s = performance.now();
      await new Promise((r) => { ch.onmessage = r; ch.send('x'); });
      ts.push(performance.now() - s);
    }
  }
  ts.sort((a, b) => a - b);
  bericht.kopplung = { rolle, verbunden: true, umlaufMedianMs: ts.length ? +ts[15].toFixed(1) : null, zustand: pc.connectionState };
  $('k-aus').textContent = `Verbunden ohne Server. ${ts.length ? 'Antwortzeit ' + ts[15].toFixed(1) + ' ms' : 'Warte auf Messung beim Tisch-Gerät.'}`;
  show();
}
$('k-oeffnen').onclick = async () => {
  $('k-aus').textContent = 'Sammle Verbindungsdaten …';
  // Kamera-Erlaubnis zuerst: dann zeigt der Browser echte lokale Adressen statt .local-Namen
  const t = await k.open();
  bericht.kopplung = { rolle: 'tisch', codeLaenge: t.code.length, kandidaten: kandidaten(t.code) };
  qr(t.code, $('k-qr')); $('k-text').value = t.code; show();
  $('k-aus').textContent = 'Lass das andere Gerät diesen Code scannen, dann scanne seinen Antwort-Code.';
  $('k-scan-antwort').hidden = false;
  $('k-scan-antwort').onclick = async () => {
    const ans = $('k-text2').value.trim() || await scan();
    await t.accept(ans);
    $('k-qr').innerHTML = '';
    connected(t.ch, t.pc, 'tisch');
  };
};
$('k-beitreten').onclick = async () => {
  const code = $('k-text').value.trim() || await scan();
  const j = await k.join(code);
  bericht.kopplung = { rolle: 'gast', codeLaenge: j.code.length, kandidaten: kandidaten(j.code) };
  qr(j.code, $('k-qr')); $('k-text2').value = j.code; show();
  $('k-aus').textContent = 'Jetzt scannt das Tisch-Gerät diesen Code.';
  j.channel.then((ch) => connected(ch, j.pc, 'gast'));
};

// 3. Passkey
$('p-pruefen').onclick = async () => {
  try {
    bericht.passkey = { ...(await pk.supported()) };
    show();
    const c = await pk.create('Fasan Spiele Probe');
    bericht.passkey = { ...bericht.passkey, angelegt: true, prfAktiv: c.prfAktiv, prfBeimAnlegen: c.prfBeimAnlegen };
    const key = crypto.getRandomValues(new Uint8Array(32));
    const hull = await pk.wrap(c.id, key);
    const back = await pk.unwrap(c.id, hull);
    bericht.passkey.huelleOk = back.every((v, i) => v === key[i]);
    $('p-aus').textContent = bericht.passkey.huelleOk ? 'Klappt: Schlüssel mit dem Passkey ver- und entschlüsselt.' : 'Fehler beim Entschlüsseln.';
  } catch (e) {
    bericht.passkey = { ...(bericht.passkey || {}), fehler: String(e.message || e) };
    $('p-aus').textContent = 'Nicht möglich: ' + (e.message || e);
  }
  show();
};
