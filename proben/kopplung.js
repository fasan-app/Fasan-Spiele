// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Phase 0: Tisch ohne Internet. Zwei Geräte verbinden sich per WebRTC-Datenkanal; die Verbindungsdaten gehen
// per QR-Code hin und zurück statt über ein Relay. Das SDP wird auf das Nötige verkürzt (ICE-Kennung, Passwort, Fingerabdruck,
// Kandidaten) und auf der Gegenseite wieder zusammengesetzt. MPL-2.0

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/// Verkürzt eine fertige Beschreibung (nach dem Sammeln der Kandidaten) auf eine Zeile Text.
export function pack(sdp, role) {
  const get = (k) => (sdp.match(new RegExp('a=' + k + ':(.*)')) || [])[1]?.trim();
  const fp = get('fingerprint').split(' ')[1].replace(/:/g, '');
  const cands = [...sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/g)]
    .map((m) => `${m[3] === 'host' ? 'h' : 's'}${m[1]}/${m[2]}`);
  return [role, get('ice-ufrag'), get('ice-pwd'), hexToB64(fp), ...cands].join('~');
}

/// Baut aus der Zeile wieder ein SDP, das alle Browser annehmen.
export function unpack(text) {
  const [role, ufrag, pwd, fp64, ...cands] = text.split('~');
  const fp = b64ToHex(fp64).match(/../g).join(':').toUpperCase();
  const lines = [
    'v=0', `o=- ${Date.now()} 2 IN IP4 127.0.0.1`, 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fp}`,
    `a=setup:${role === 'o' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144',
  ];
  cands.forEach((c, i) => {
    const [addr, port] = c.slice(1).split('/');
    const host = c[0] === 'h';
    lines.push(`a=candidate:${i + 1} 1 udp ${host ? 2122260223 - i : 1686052607 - i} ${addr} ${port} typ ${host ? 'host' : 'srflx raddr 0.0.0.0 rport 0'}`);
  });
  lines.push('a=end-of-candidates');
  return { type: role === 'o' ? 'offer' : 'answer', sdp: lines.join('\r\n') + '\r\n' };
}

function hexToB64(h) {
  let bits = '', out = '';
  for (const c of h) bits += parseInt(c, 16).toString(2).padStart(4, '0');
  while (bits.length % 6) bits += '0';
  for (let i = 0; i < bits.length; i += 6) out += B64[parseInt(bits.slice(i, i + 6), 2)];
  return out;
}
function b64ToHex(s) {
  let bits = '';
  for (const c of s) bits += B64.indexOf(c).toString(2).padStart(6, '0');
  return bits.slice(0, 256).match(/.{4}/g).map((b) => parseInt(b, 2).toString(16)).join('');
}

const waitGathered = (pc, ms) => new Promise((res) => {
  if (pc.iceGatheringState === 'complete') return res();
  const t = setTimeout(res, ms);
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
});

/// Gerät A: öffnet den Tisch. `iceServers` leer = ohne jeden Server (nur lokales Netz).
export async function open({ iceServers = [], gatherMs = 3000 } = {}) {
  const pc = new RTCPeerConnection({ iceServers });
  const ch = pc.createDataChannel('tisch', { ordered: true });
  await pc.setLocalDescription(await pc.createOffer());
  await waitGathered(pc, gatherMs);
  return { pc, ch, code: pack(pc.localDescription.sdp, 'o'), accept: (answer) => pc.setRemoteDescription(unpack(answer)) };
}

/// Gerät B: nimmt den Code von A und gibt seinen Antwort-Code zurück.
export async function join(code, { iceServers = [], gatherMs = 3000 } = {}) {
  const pc = new RTCPeerConnection({ iceServers });
  const channel = new Promise((res) => pc.addEventListener('datachannel', (e) => res(e.channel)));
  await pc.setRemoteDescription(unpack(code));
  await pc.setLocalDescription(await pc.createAnswer());
  await waitGathered(pc, gatherMs);
  return { pc, channel, code: pack(pc.localDescription.sdp, 'a') };
}
