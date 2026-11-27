import { TYPE_KEYS } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseCredentials(body, { checkPasswordLength = false } = {}) {
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!EMAIL_RE.test(email) || email.length > 255) return { error: "รูปแบบอีเมลไม่ถูกต้อง" };
  if (!password) return { error: "กรุณากรอกรหัสผ่าน" };
  // bcrypt ใช้ได้สูงสุด 72 bytes
  if (checkPasswordLength && (password.length < 8 || Buffer.byteLength(password) > 72))
    return { error: "รหัสผ่านต้องยาว 8-72 ตัวอักษร" };
  return { value: { email, password } };
}

export function parseStore(body) {
  const name = String(body?.name ?? "").trim();
  const rate = Number(body?.rate);
  const rawUrl = body?.url ? String(body.url).trim() : "";
  const payment_info = body?.payment_info ? String(body.payment_info).trim() : "";

  if (payment_info.length > 255) return { error: "ช่องทางรับเงินยาวเกิน 255 ตัวอักษร" };
  if (!name || name.length > 100) return { error: "ชื่อร้านไม่ถูกต้อง (1-100 ตัวอักษร)" };
  if (!TYPE_KEYS.includes(body?.topup_type)) return { error: "รูปแบบการเติมไม่ถูกต้อง" };
  // เรท = Robux ต่อ 1 บาท (เช่น 4.5)
  if (!(rate > 0 && rate < 1000)) return { error: "เรทต้องเป็นตัวเลขมากกว่า 0 (Robux ต่อ 1 บาท)" };

  let url = null;
  if (rawUrl) {
    try {
      const u = new URL(rawUrl);
      // กัน javascript: และ scheme อันตราย
      if (!["http:", "https:"].includes(u.protocol) || rawUrl.length > 500) throw new Error();
      url = u.toString();
    } catch {
      return { error: "URL ต้องขึ้นต้นด้วย http:// หรือ https://" };
    }
  }

  return {
    value: { name, topup_type: body.topup_type, rate: rate.toFixed(4), url, payment_info: payment_info || null },
  };
}

// ใบสมัครเป็นร้านค้า
export function parseApplication(body) {
  const shop_name = String(body?.shop_name ?? "").trim();
  const contact = String(body?.contact ?? "").trim();
  const description = String(body?.description ?? "").trim();
  if (shop_name.length < 2 || shop_name.length > 100) return { error: "ชื่อร้านต้องยาว 2-100 ตัวอักษร" };
  if (contact.length < 3 || contact.length > 100) return { error: "กรุณากรอกช่องทางติดต่อ (เช่น LINE, Facebook, เบอร์โทร)" };
  if (description.length > 500) return { error: "รายละเอียดยาวเกิน 500 ตัวอักษร" };
  return { value: { shop_name, contact, description: description || null } };
}

// คำสั่งซื้อ (ช่องข้อความ; ไฟล์สลิปตรวจแยกใน API)
export function parseOrder(f) {
  const storeId = Number(f?.store_id);
  const username = String(f?.roblox_username ?? "").trim().replace(/^@/, "");
  const thb = Number(f?.thb_amount);
  const contact = String(f?.contact ?? "").trim();
  const note = String(f?.note ?? "").trim();

  if (!Number.isInteger(storeId) || storeId <= 0) return { error: "ไม่พบร้านค้า" };
  if (username.length < 3 || username.length > 50) return { error: "กรุณากรอกชื่อผู้ใช้/กลุ่ม (3-50 ตัวอักษร)" };
  if (!(thb >= 10 && thb <= 50000)) return { error: "ยอดชำระต้องอยู่ระหว่าง 10 - 50,000 บาท" };
  if (contact.length > 100) return { error: "ช่องทางติดต่อยาวเกิน 100 ตัวอักษร" };
  if (note.length > 255) return { error: "หมายเหตุยาวเกิน 255 ตัวอักษร" };

  return {
    value: {
      store_id: storeId,
      roblox_username: username,
      thb_amount: Math.round(thb * 100) / 100,
      contact: contact || null,
      note: note || null,
    },
  };
}

// ตรวจข้อมูลปลายทางตามรูปแบบการเติมของร้าน
export function checkOrderTarget(type, username, password) {
  if (type === "gift_card") return { error: "ร้านนี้ขายเป็นกิฟต์การ์ด/โค้ด กรุณาสั่งซื้อที่เว็บร้านโดยตรง" };
  if (type === "id_pass") {
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username))
      return { error: "ชื่อผู้ใช้ Roblox ต้องเป็นตัวอักษร/ตัวเลข/_ ยาว 3-20 ตัว" };
    const pw = String(password ?? "");
    if (pw.length < 6 || pw.length > 64) return { error: "รหัสผ่านต้องยาว 6-64 ตัวอักษร" };
    return { value: { password: pw } };
  }
  if (!/^[\p{L}\p{N} _.#@-]{3,50}$/u.test(username))
    return { error: "ชื่อผู้ใช้/ชื่อกลุ่มมีอักขระที่ไม่รองรับ (3-50 ตัวอักษร)" };
  return { value: { password: null } };
}
