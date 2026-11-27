import { pool } from "@/lib/db";
import { requireRole } from "@/lib/guard";

// แอดมินอนุมัติ/ปฏิเสธใบสมัคร  body: { action: "approve" | "reject", note?: string }
export async function PATCH(req, { params }) {
  const g = await requireRole("admin");
  if (g.error) return g.error;

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "id ไม่ถูกต้อง" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (!["approve", "reject"].includes(action))
    return Response.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
  const note = String(body?.note ?? "").trim().slice(0, 255) || null;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      "SELECT user_id, status FROM store_applications WHERE id = ? FOR UPDATE",
      [id]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return Response.json({ error: "ไม่พบใบสมัคร" }, { status: 404 });
    }
    if (rows[0].status !== "pending") {
      await conn.rollback();
      return Response.json({ error: "ใบสมัครนี้ถูกพิจารณาไปแล้ว" }, { status: 409 });
    }

    await conn.execute(
      "UPDATE store_applications SET status = ?, admin_note = ?, reviewed_at = NOW() WHERE id = ?",
      [action === "approve" ? "approved" : "rejected", note, id]
    );
    if (action === "approve") {
      // เลื่อนเฉพาะ role 'user' เป็น 'store' (ไม่ลดสิทธิ์แอดมิน)
      await conn.execute("UPDATE users SET role = 'store' WHERE id = ? AND role = 'user'", [rows[0].user_id]);
    }

    await conn.commit();
    return Response.json({ ok: true });
  } catch (e) {
    await conn.rollback().catch(() => {});
    console.error(e);
    return Response.json({ error: "ดำเนินการไม่สำเร็จ" }, { status: 500 });
  } finally {
    conn.release();
  }
}
