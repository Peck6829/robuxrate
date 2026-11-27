import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// เข้ารหัสรหัสผ่านที่ลูกค้ากรอก (AES-256-GCM) ด้วย ORDER_SECRET ใน .env.local
function key() {
  const s = process.env.ORDER_SECRET;
  if (!s || s.length < 32) throw new Error("ORDER_SECRET ต้องยาวอย่างน้อย 32 ตัวอักษร");
  return createHash("sha256").update(s).digest();
}

export const hasOrderSecret = () => (process.env.ORDER_SECRET ?? "").length >= 32;

export function encryptText(text) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

export function decryptText(b64) {
  const b = Buffer.from(b64, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
