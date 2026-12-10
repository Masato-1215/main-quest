/**
 * Web Push を送るための暗号化と署名。外部のライブラリを使わず、Workers の WebCrypto だけで作る。
 *
 * - 中身の暗号化：RFC 8291（aes128gcm）。通知の文は、ブラウザの会社（Apple など）にも読めない
 * - 送り主の証明：RFC 8292（VAPID）。このサーバーの鍵で署名した JWT を付ける
 */

export interface PushSubscription {
  endpoint: string;
  /** 端末の公開鍵（base64url、65バイト） */
  p256dh: string;
  /** 端末の合言葉（base64url、16バイト） */
  auth: string;
}

export interface VapidKeys {
  /** 公開鍵（base64url、65バイトの生の形）。ブラウザの登録にも渡す */
  publicKey: string;
  /** 秘密鍵（JWK）。DB にだけ置き、ブラウザには出さない */
  privateJwk: JsonWebKey;
}

// ---- base64url ----

export function b64urlEncode(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlDecode(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
}

const text = (s: string) => new TextEncoder().encode(s);

// ---- VAPID の鍵と署名 ----

export async function generateVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const raw = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const privateJwk = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
  return { publicKey: b64urlEncode(raw), privateJwk };
}

/** VAPID の JWT。aud は通知の送り先のサーバー（https://web.push.apple.com など） */
export async function vapidJwt(args: { keys: VapidKeys; audience: string; subject: string; now?: number }) {
  const now = Math.floor((args.now ?? Date.now()) / 1000);
  const header = b64urlEncode(text(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64urlEncode(text(JSON.stringify({ aud: args.audience, exp: now + 12 * 3600, sub: args.subject })));
  const key = await crypto.subtle.importKey("jwk", args.keys.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
  ]);
  // WebCrypto の ECDSA 署名は r||s の64バイトで、JWT（ES256）の形そのまま
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text(`${header}.${claims}`));
  return `${header}.${claims}.${b64urlEncode(new Uint8Array(sig))}`;
}

// ---- 中身の暗号化（RFC 8291） ----

async function hkdf(salt: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, length: number) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8);
  return new Uint8Array(bits);
}

/**
 * 通知の中身を、端末だけが読める形に暗号化する。
 * 返り値は、そのまま POST の本文にできる（ヘッダー＋暗号文）。
 * asKeys・salt はテストのためだけに渡せる（ふだんは毎回ランダム）。
 */
export async function encryptPayload(
  sub: Pick<PushSubscription, "p256dh" | "auth">,
  payload: Uint8Array,
  opts: { asKeys?: CryptoKeyPair; salt?: Uint8Array<ArrayBuffer> } = {},
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = b64urlDecode(sub.p256dh);
  const authSecret = b64urlDecode(sub.auth);
  const asKeys =
    opts.asKeys ??
    ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair);
  const asPublic = new Uint8Array((await crypto.subtle.exportKey("raw", asKeys.publicKey)) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asKeys.privateKey, 256),
  );

  const ikm = await hkdf(authSecret, ecdhSecret, concat(text("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = opts.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, text("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, text("Content-Encoding: nonce\0"), 12);

  // 1つの記録に収める。最後の記録の区切りは 0x02
  const plain = concat(payload, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, plain));

  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

/** 送った結果。gone は「この登録はもう使えない」（消してよい） */
export type PushResult = { ok: true } | { ok: false; status: number; gone: boolean };

export async function sendPush(args: {
  subscription: PushSubscription;
  payload: unknown;
  keys: VapidKeys;
  subject: string;
  ttlSeconds?: number;
}): Promise<PushResult> {
  const body = await encryptPayload(args.subscription, text(JSON.stringify(args.payload)));
  const audience = new URL(args.subscription.endpoint).origin;
  const jwt = await vapidJwt({ keys: args.keys, audience, subject: args.subject });
  const res = await fetch(args.subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${jwt}, k=${args.keys.publicKey}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(args.ttlSeconds ?? 12 * 3600),
      Urgency: "high",
    },
    body,
  });
  if (res.ok) return { ok: true };
  return { ok: false, status: res.status, gone: res.status === 404 || res.status === 410 };
}
