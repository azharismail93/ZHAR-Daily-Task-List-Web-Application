// Web Push with the built-in crypto only: message encryption (RFC 8291) and sender signature (RFC 8292).
const enc = new TextEncoder();
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { out.set(x, i); i += x.length; } return out; };
const hkdf = async (salt, key, info, length) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), length * 8));

export async function encrypt(text, p256dh, auth) {
  const theirs = unb64(p256dh), salt = crypto.getRandomValues(new Uint8Array(16)), curve = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = await crypto.subtle.generateKey(curve, true, ['deriveBits']), mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, curve, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(unb64(auth), shared, join(enc.encode('WebPush: info\0'), theirs, mine), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, body);
}

export async function newKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  return { pub: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}

export async function signature(endpoint, keys, contact) {
  const part = o => b64(enc.encode(JSON.stringify(o)));
  const data = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contact });
  const key = await crypto.subtle.importKey('jwk', keys.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return 'vapid t=' + data + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(data))) + ', k=' + keys.pub;
}

// The words in the notification: every unfinished task, as Status: customer – task (due).
export function message(space, tasks) {
  const n = tasks.length, life = space === 'life', lines = [];
  let size = 0;
  for (const t of tasks) {
    const state = [t.urgent && (life ? 'important' : 'urgent'), t.in_progress && (life ? 'doing it' : 'in progress')].filter(Boolean).join(', ');
    const line = (state ? state[0].toUpperCase() + state.slice(1) + ': ' : '') + (t.customer ? t.customer + ' – ' : '') + t.text + (t.due ? ' (' + t.due + ')' : '');
    size += enc.encode(JSON.stringify(line)).length + 2;
    if (size > 3000) break; // a push message can hold about 4,000 bytes
    lines.push(n > 1 ? '• ' + line : line);
  }
  if (lines.length < n) lines.push('and ' + (n - lines.length) + ' more');
  return { title: n + (life ? (n === 1 ? ' thing' : ' things') : (n === 1 ? ' task' : ' tasks')) + ' to do today', body: lines.join('\n') };
}
