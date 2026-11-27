import { pool } from "@/lib/db";
import { requireUser } from "@/lib/guard";

// เปลี่ยนสถานะออเดอร์  body: { action, reason? }
//  ผู้ซื้อ:        cancel   (รอตรวจสลิป -> ยกเลิก)
//  ร้านค้า/แอดมิน: verify   (รอตรวจสลิป -> ชำระแล้ว/กำลังเติม)
//                  reject   (รอตรวจสลิป -> ปฏิเสธ, ต้องมีเหตุผล)
//                  complete (กำลังเติม -> เติมสำเร็จ)
export async function PATCH(req, { params }) {
  const g = await requireUser();
  if (g.error) return g.error;

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "id ไม่ถูกต้อง" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const action = body?.action;

  const [rows] = await pool.execute(
    `SELECT o.id, o.status, o.buyer_id, s.owner_id
       FROM orders o JOIN stores s ON s.id = o.store_id WHERE o.id = ?`,
    [id]
  );
  const o = rows[0];
  if (!o) return Response.json({ error: "ไม่พบออเดอร์" }, { status: 404 });

  const u = g.user;
  const isBuyer = o.buyer_id === u.id;
  const isStaff = u.role === "admin" || (u.role === "store" && o.owner_id === u.id);
  // คนนอกไม่ควรรู้ว่ามีออเดอร์นี้อยู่
  if (!isBuyer && !isStaff) return Response.json({ error: "ไม่พบออเดอร์" }, { status: 404 });

  const rules = {
    cancel: { allowed: isBuyer, from: "pending_verification", to: "cancelled" },
    verify: { allowed: isStaff, from: "pending_verification", to: "paid_verified" },
    reject: { allowed: isStaff, from: "pending_verification", to: "rejected" },
    complete: { allowed: isStaff, from: "paid_verified", to: "completed" },
  };
  const rule = rules[action];
  if (!rule) return Response.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
  if (!rule.allowed) return Response.json({ error: "ไม่มีสิทธิ์ทำรายการนี้" }, { status: 403 });

  let reason = null;
  if (action === "reject") {
    reason = String(body?.reason ?? "").trim().slice(0, 255);
    if (!reason) return Response.json({ error: "กรุณาระบุเหตุผลที่ปฏิเสธ" }, { status: 400 });
  }

  try {
    // เงื่อนไข status ใน WHERE ป้องกันกดซ้ำ/สถานะเปลี่ยนไปแล้ว
    const [r] = await pool.execute(
      `UPDATE orders SET status = ?, reject_reason = ?,
              completed_at = ${rule.to === "completed" ? "NOW()" : "completed_at"},
              roblox_password_enc = ${["completed", "rejected", "cancelled"].includes(rule.to) ? "NULL" : "roblox_password_enc"}
        WHERE id = ? AND status = ?`,
      [rule.to, reason, id, rule.from]
    );
    if (r.affectedRows === 0)
      return Response.json({ error: "สถานะออเดอร์เปลี่ยนไปแล้ว กรุณารีเฟรช" }, { status: 409 });
    return Response.json({ ok: true, status: rule.to });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "อัปเดตออเดอร์ไม่สำเร็จ" }, { status: 500 });
  }
}
