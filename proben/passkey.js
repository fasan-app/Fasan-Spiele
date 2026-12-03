// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Phase 0: Konto per Passkey. Die PRF-Erweiterung von WebAuthn liefert je Passkey ein festes 32-Byte-Geheimnis;
// daraus wird per HKDF ein AES-GCM-Schlüssel, der den Kontoschlüssel verschlüsselt. Die verschlüsselte Hülle darf auf Relays liegen.
// Spezifikation: w3.org/TR/webauthn-3 (prf-Erweiterung). MPL-2.0

const SALT = new TextEncoder().encode('fasan-spiele/konto/v1');
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function supported() {
  const pk = !!window.PublicKeyCredential;
  const caps = pk && PublicKeyCredential.getClientCapabilities ? await PublicKeyCredential.getClientCapabilities() : {};
  return { webauthn: pk, prfLaut: caps['extension:prf'] ?? 'unbekannt' };
}

/// Legt einen Passkey an. `prfBeimAnlegen` sagt, ob der Browser PRF schon beim Anlegen kann.
export async function create(name = 'Fasan Spiele') {
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: 'Fasan Spiele' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name, displayName: name },
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -8 }],
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    extensions: { prf: { eval: { first: SALT } } },
  } });
  const prf = cred.getClientExtensionResults().prf || {};
  return { id: b64(new Uint8Array(cred.rawId)), prfAktiv: !!prf.enabled, prfBeimAnlegen: !!prf.results };
}

async function secret(id) {
  const a = await navigator.credentials.get({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials: id ? [{ type: 'public-key', id: unb64(id) }] : [],
    userVerification: 'required',
    extensions: { prf: { eval: { first: SALT } } },
  } });
  const r = a.getClientExtensionResults().prf?.results?.first;
  if (!r) throw new Error('Dieser Browser oder Passkey liefert kein PRF.');
  const base = await crypto.subtle.importKey('raw', r, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: SALT, info: new TextEncoder().encode('huelle') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/// Verschlüsselt den Kontoschlüssel (Bytes) mit dem Passkey. Ergebnis: Text für das Relay.
export async function wrap(id, accountKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await secret(id), accountKey));
  return 'v1.' + b64(iv) + '.' + b64(ct);
}
export async function unwrap(id, hull) {
  const [, iv, ct] = hull.split('.');
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await secret(id), unb64(ct)));
}
