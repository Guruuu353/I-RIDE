// A LiveKit access token is a normal HS256 JWT.
const b64 = d => btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const part = o => b64(new TextEncoder().encode(JSON.stringify(o)));
export async function liveToken(key, secret, identity, room, canPublish) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ iss: key, sub: identity, nbf: now - 10, exp: now + 3600, video: { room, roomJoin: true, canPublish, canSubscribe: true } })}`;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `${body}.${b64(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(body)))}`;
}
