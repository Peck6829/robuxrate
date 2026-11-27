import { pool } from "@/lib/db";
import { requireUser } from "@/lib/guard";

// ช่องทางรับเงินของร้าน: ให้เฉพาะผู้ที่ล็อกอินแล้วตอนจะสั่งซื้อ
export async function GET(_req, { params }) {
  const g = await requireUser();
  if (g.error) return g.error;

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0)
    return Response.json({ error: "id ไม่ถูกต้อง" }, { status: 400 });

  const [rows] = await pool.execute(
    "SELECT name, rate, payment_info FROM stores WHERE id = ? AND is_active = 1",
    [id]
  );
  const s = rows[0];
  if (!s || !s.payment_info) return Response.json({ error: "ร้านนี้ยังไม่เปิดรับออเดอร์" }, { status: 404 });

  return Response.json(
    { name: s.name, rate: Number(s.rate), payment_info: s.payment_info },
    { headers: { "Cache-Control": "no-store" } }
  );
}
