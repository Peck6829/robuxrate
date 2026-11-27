import { pool } from "@/lib/db";
import { requireRole } from "@/lib/guard";

// แอดมินดูใบสมัคร: ?status=pending (ค่าเริ่มต้น) | approved | rejected | all
export async function GET(req) {
  const g = await requireRole("admin");
  if (g.error) return g.error;

  const status = new URL(req.url).searchParams.get("status") ?? "pending";
  const allowed = ["pending", "approved", "rejected", "all"];
  if (!allowed.includes(status)) return Response.json({ error: "status ไม่ถูกต้อง" }, { status: 400 });

  const where = status === "all" ? "" : "WHERE a.status = ?";
  const [rows] = await pool.execute(
    `SELECT a.id, a.shop_name, a.contact, a.description, a.status, a.admin_note, a.created_at, u.email
       FROM store_applications a JOIN users u ON u.id = a.user_id
       ${where} ORDER BY a.id DESC LIMIT 100`,
    status === "all" ? [] : [status]
  );
  return Response.json(rows, { headers: { "Cache-Control": "no-store" } });
}
