import { pool } from "@/lib/db";
import { requireUser } from "@/lib/guard";

// รูปสลิป: ดูได้เฉพาะผู้ซื้อ, เจ้าของร้านนั้น และแอดมิน (ข้อมูลการเงินเป็นความลับ)
export async function GET(_req, { params }) {
  const g = await requireUser();
  if (g.error) return g.error;

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });

  const [rows] = await pool.execute(
    `SELECT o.buyer_id, s.owner_id, sl.mime, sl.data
       FROM orders o
       JOIN stores s ON s.id = o.store_id
       JOIN order_slips sl ON sl.order_id = o.id
      WHERE o.id = ?`,
    [id]
  );
  const row = rows[0];
  const u = g.user;
  const allowed =
    row && (u.id === row.buyer_id || u.role === "admin" || (u.role === "store" && u.id === row.owner_id));
  if (!allowed) return new Response("Not found", { status: 404 });

  return new Response(row.data, {
    headers: {
      "Content-Type": row.mime, // มาจากการตรวจไบต์ตอนอัปโหลด ไม่ใช่ค่าจาก client
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
    },
  });
}
