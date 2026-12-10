/**
 * ログインに使う小さな暗号の道具。Workers と Node の両方にある WebCrypto だけを使う。
 */

const encoder = new TextEncoder();

/** 推測できないランダムな文字列（Cookie に入れる合言葉）を作る */
export function randomToken(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

/** 文字列の SHA-256 ハッシュ（16進数）。DB には合言葉そのものではなくこれを保存する */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return toHex(new Uint8Array(digest));
}

/**
 * 2つの文字列が同じかを、かかる時間から中身を推測されない方法で比べる。
 * 先にハッシュにして長さをそろえ、全バイトを必ず最後まで見る。
 */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) {
    diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  }
  return diff === 0;
}

function toHex(buf: Uint8Array): string {
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}
