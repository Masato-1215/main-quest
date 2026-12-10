import { createECDH, createPublicKey, verify } from "node:crypto";
// @ts-expect-error 型定義のないテスト用のライブラリ（web-push が使っている RFC 8188 の実装）
import ece from "http_ece";
import { describe, expect, it } from "vitest";
import { b64urlDecode, b64urlEncode, encryptPayload, generateVapidKeys, vapidJwt } from "./webpush";

describe("encryptPayload", () => {
  it("別の実装（http_ece）で、端末の鍵で元の文に戻せる", async () => {
    const ua = createECDH("prime256v1");
    ua.generateKeys();
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const sub = { p256dh: b64urlEncode(ua.getPublicKey()), auth: b64urlEncode(auth) };

    const message = JSON.stringify({ title: "本日のクエスト", body: "3件のクエストが届きました。" });
    const body = await encryptPayload(sub, new TextEncoder().encode(message));
    const plain = ece.decrypt(Buffer.from(body), { version: "aes128gcm", privateKey: ua, authSecret: Buffer.from(auth) });
    expect(plain.toString("utf8")).toBe(message);
  });

  it("本文の頭は salt(16) + rs(4096) + 鍵の長さ(65) + 送り手の公開鍵", async () => {
    const ua = createECDH("prime256v1");
    ua.generateKeys();
    const salt = new Uint8Array(16).fill(7);
    const body = await encryptPayload(
      { p256dh: b64urlEncode(ua.getPublicKey()), auth: b64urlEncode(new Uint8Array(16)) },
      new TextEncoder().encode("x"),
      { salt },
    );
    expect([...body.slice(0, 16)]).toEqual([...salt]);
    expect(new DataView(body.buffer).getUint32(16)).toBe(4096);
    expect(body[20]).toBe(65);
    expect(body[21]).toBe(4); // 圧縮していない公開鍵は 0x04 で始まる
  });
});

describe("vapidJwt", () => {
  it("公開鍵で署名を確かめられ、aud・exp・sub が入っている", async () => {
    const keys = await generateVapidKeys();
    const jwt = await vapidJwt({ keys, audience: "https://web.push.apple.com", subject: "https://example.com", now: 0 });
    const [h, c, s] = jwt.split(".") as [string, string, string];
    expect(JSON.parse(new TextDecoder().decode(b64urlDecode(c)))).toEqual({
      aud: "https://web.push.apple.com",
      exp: 12 * 3600,
      sub: "https://example.com",
    });
    const pub = b64urlDecode(keys.publicKey);
    const key = createPublicKey({
      key: { kty: "EC", crv: "P-256", x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33)) },
      format: "jwk",
    });
    const ok = verify("sha256", Buffer.from(`${h}.${c}`), { key, dsaEncoding: "ieee-p1363" }, b64urlDecode(s));
    expect(ok).toBe(true);
  });
});
