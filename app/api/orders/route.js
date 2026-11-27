import { createHash } from "node:crypto";
import { pool } from "@/lib/db";
import { requireUser } from "@/lib/guard";
import { parseOrder, checkOrderTarget } from "@/lib/validate";
import { serverError } from "@/lib/errors";
import { encryptText, hasOrderSecret } from "@/lib/crypto";
import { MAX_SLIP_BYTES, detectImageMime } from "@/lib/slip";

// ออเดอร์ของฉัน (ฝั่งผู้ซื้อ)
export async function GET() {
  const g = await requireUser();
  if (g.error) return g.error;

  const [rows] = await pool.execute(
    `SELECT o.id, o.store_id, s.name AS store_name, o.roblox_username, o.thb_amount, o.rate_snapshot,
            o.robux_amount, o.status, o.reject_reason, o.created_at, o.updated_at, o.completed_at
       FROM orders o JOIN stores s ON s.id = o.store_id
      WHERE o.buyer_id = ? ORDER BY o.id DESC LIMIT 50`,
    [g.user.id]
  );
  const orders = rows.map((r) => ({
    ...r,
    thb_amount: Number(r.thb_amount),
    rate_snapshot: Number(r.rate_snapshot),
  }));
  return Response.json(orders, { headers: { "Cache-Control": "no-store" } });
}

// สั่งซื้อ + แนบสลิป (multipart/form-data) -> ส่งให้ร้านตรวจสอบ
export async function POST(req) {
  const g = await requireUser();
  if (g.error) return g.error;

  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });

  const fields = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;
  const parsed = parseOrder(fields);
  if (parsed.error) return Response.json({ error: parsed.error }, { status: 400 });
  const o = parsed.value;

  // ตรวจไฟล์สลิป
  const file = form.get("slip");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function")
    return Response.json({ error: "กรุณาแนบสลิปการโอนเงิน" }, { status: 400 });
  if (file.size > MAX_SLIP_BYTES)
    return Response.json({ error: "ไฟล์สลิปใหญ่เกินไป (สูงสุด 1 MB)" }, { status: 413 });
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = detectImageMime(buf);
  if (!mime) return Response.json({ error: "สลิปต้องเป็นรูป JPG, PNG หรือ WEBP" }, { status: 400 });
  const hash = createHash("sha256").update(buf).digest("hex");

  try {
    const [stores] = await pool.execute(
      "SELECT id, owner_id, topup_type, rate, payment_info, is_active FROM stores WHERE id = ?",
      [o.store_id]
    );
    const store = stores[0];
    if (!store || !store.is_active || !store.payment_info)
      return Response.json({ error: "ร้านนี้ยังไม่เปิดรับออเดอร์" }, { status: 400 });
    if (store.owner_id === g.user.id)
      return Response.json({ error: "ไม่สามารถสั่งซื้อจากร้านของตัวเองได้" }, { status: 400 });

    const target = checkOrderTarget(store.topup_type, o.roblox_username, fields.roblox_password);
    if (target.error) return Response.json({ error: target.error }, { status: 400 });
    if (target.value.password && !hasOrderSecret())
      return Response.json({ error: "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า ORDER_SECRET" }, { status: 500 });
    const passwordEnc = target.value.password ? encryptText(target.value.password) : null;

    // กันสแปม: รอตรวจพร้อมกันได้ไม่เกิน 5 ออเดอร์
    const [[cnt]] = await pool.execute(
      "SELECT COUNT(*) AS c FROM orders WHERE buyer_id = ? AND status = 'pending_verification'",
      [g.user.id]
    );
    if (Number(cnt.c) >= 5)
      return Response.json({ error: "มีออเดอร์รอตรวจสลิปครบ 5 รายการแล้ว กรุณารอร้านตรวจสอบก่อน" }, { status: 429 });

    // กันใช้สลิปเดิมซ้ำ (ยกเว้นออเดอร์เดิมถูกปฏิเสธ/ยกเลิก)
    const [dup] = await pool.execute(
      `SELECT o.id FROM order_slips sl JOIN orders o ON o.id = sl.order_id
        WHERE sl.slip_hash = ? AND o.status IN ('pending_verification','paid_verified','completed') LIMIT 1`,
      [hash]
    );
    if (dup.length > 0)
      return Response.json({ error: "สลิปนี้ถูกใช้กับออเดอร์อื่นแล้ว" }, { status: 409 });

    const rate = Number(store.rate);
    const robux = Math.floor(o.thb_amount * rate);
    if (robux < 1) return Response.json({ error: "ยอดชำระน้อยเกินไป" }, { status: 400 });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [r] = await conn.execute(
        `INSERT INTO orders (store_id, buyer_id, roblox_username, contact, note, thb_amount, rate_snapshot, robux_amount, roblox_password_enc)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [o.store_id, g.user.id, o.roblox_username, o.contact, o.note, o.thb_amount, rate.toFixed(4), robux, passwordEnc]
      );
      await conn.execute(
        "INSERT INTO order_slips (order_id, mime, slip_hash, data) VALUES (?, ?, ?, ?)",
        [r.insertId, mime, hash, buf]
      );
      await conn.commit();
      return Response.json({ id: r.insertId, robux_amount: robux }, { status: 201 });
    } catch (e) {
      await conn.rollback().catch(() => {});
      throw e;
    } finally {
      conn.release();
    }
  } catch (e) {
    if (e?.code === "ER_NET_PACKET_TOO_LARGE")
      return Response.json({ error: "ไฟล์สลิปใหญ่เกินที่ฐานข้อมูลรับได้ ลองลดขนาดรูป" }, { status: 413 });
    return serverError(e, "สั่งซื้อไม่สำเร็จ กรุณาลองใหม่");
  }
}
