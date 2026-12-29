// Private file storage on Cloudflare R2 (S3-compatible). Nothing in the bucket is public: the
// site hands out links that are signed for one file and stop working after a few hours.
import { createHash, createHmac } from "node:crypto";

const env = () => ({
  account: process.env.R2_ACCOUNT_ID,
  bucket: process.env.R2_BUCKET,
  id: process.env.R2_ACCESS_KEY_ID,
  secret: process.env.R2_SECRET_ACCESS_KEY,
});
export const r2Configured = () => Object.values(env()).every(Boolean);

const hmac = (key, s) => createHmac("sha256", key).update(s).digest();
const encode = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// AWS Signature V4 in the query string: a URL that allows one method on one file until it expires
export function signedUrl(method, key, seconds, now = new Date()) {
  const { account, bucket, id, secret } = env();
  const host = `${account}.r2.cloudflarestorage.com`;
  const path = `/${encode(bucket)}/${key.split("/").map(encode).join("/")}`;
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const scope = `${stamp.slice(0, 8)}/auto/s3/aws4_request`;
  const query = Object.entries({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${id}/${scope}`,
    "X-Amz-Date": stamp,
    "X-Amz-Expires": String(seconds),
    "X-Amz-SignedHeaders": "host",
  })
    .map(([k, v]) => `${encode(k)}=${encode(v)}`)
    .join("&");
  const request = [method, path, query, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, createHash("sha256").update(request).digest("hex")].join("\n");
  const signing = ["auto", "s3", "aws4_request"].reduce(hmac, hmac(`AWS4${secret}`, stamp.slice(0, 8)));
  return `https://${host}${path}?${query}&X-Amz-Signature=${hmac(signing, toSign).toString("hex")}`;
}

export async function getFile(key) {
  const res = await fetch(signedUrl("GET", key, 300));
  if (!res.ok) throw new Error(`R2 download failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
export async function putFile(key, bytes, type, keep) {
  const headers = { "Content-Type": type, ...(keep ? { "Cache-Control": keep } : {}) };
  const res = await fetch(signedUrl("PUT", key, 300), { method: "PUT", body: bytes, headers });
  if (!res.ok) throw new Error(`R2 upload failed: ${res.status}`);
}
export async function deleteFile(key) {
  const res = await fetch(signedUrl("DELETE", key, 60), { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`R2 delete failed: ${res.status}`);
}
