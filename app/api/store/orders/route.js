import { pool } from "@/lib/db";
import { requireRole } from "@/lib/guard";

// ซ่อนอีเมลผู้ซื้อบางส่วน (ร้านใช้ชื่อผู้ใช้ Roblox/ช่องทางติดต่อที่ผู้ซื้อกรอกเอง)
function maskEmail(email) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}***@${domain}`;
}

// แดชบอร์ดร้านค้า: ออเดอร์ของร้านตัวเอง (แอดมินเห็นทุกร้าน)
export async function GET() {
  const g = await requireRole("store", "admin");
  if (g.error) return g.error;

  const isAdmin = g.user.role === "admin";
  const [rows] = await pool.execute(
    `SELECT o.id, o.store_id, s.name AS store_name, s.topup_type, (o.roblox_password_enc IS NOT NULL) AS has_credentials, o.roblox_username, o.contact, o.note,
            o.thb_amount, o.rate_snapshot, o.robux_amount, o.status, o.reject_reason,
            o.created_at, o.updated_at, o.completed_at, u.email AS buyer_email
       FROM orders o
       JOIN stores s ON s.id = o.store_id
       JOIN users u ON u.id = o.buyer_id
      ${isAdmin ? "" : "WHERE s.owner_id = ?"}
      ORDER BY o.id DESC LIMIT 100`,
    isAdmin ? [] : [g.user.id]
  );

  const orders = rows.map(({ buyer_email, ...r }) => ({
    ...r,
    has_credentials: Boolean(r.has_credentials),
    thb_amount: Number(r.thb_amount),
    rate_snapshot: Number(r.rate_snapshot),
    buyer: maskEmail(buyer_email),
  }));
  return Response.json(orders, { headers: { "Cache-Control": "no-store" } });
}
