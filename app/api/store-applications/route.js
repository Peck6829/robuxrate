import { pool } from "@/lib/db";
import { requireUser } from "@/lib/guard";
import { parseApplication } from "@/lib/validate";

// ใบสมัครล่าสุดของฉัน
export async function GET() {
  const g = await requireUser();
  if (g.error) return g.error;

  const [rows] = await pool.execute(
    `SELECT id, shop_name, status, admin_note, created_at
       FROM store_applications WHERE user_id = ? ORDER BY id DESC LIMIT 1`,
    [g.user.id]
  );
  return Response.json({ application: rows[0] ?? null }, { headers: { "Cache-Control": "no-store" } });
}

// ผู้ใช้ทั่วไปส่งใบสมัครเป็นร้านค้า -> รอแอดมินอนุมัติ
export async function POST(req) {
  const g = await requireUser();
  if (g.error) return g.error;
  if (g.user.role !== "user")
    return Response.json({ error: "บัญชีนี้เป็นร้านค้าหรือแอดมินอยู่แล้ว" }, { status: 400 });

  const parsed = parseApplication(await req.json().catch(() => null));
  if (parsed.error) return Response.json({ error: parsed.error }, { status: 400 });

  try {
    const [pending] = await pool.execute(
      "SELECT id FROM store_applications WHERE user_id = ? AND status = 'pending' LIMIT 1",
      [g.user.id]
    );
    if (pending.length > 0)
      return Response.json({ error: "คุณมีใบสมัครที่รออนุมัติอยู่แล้ว" }, { status: 409 });

    const a = parsed.value;
    const [r] = await pool.execute(
      "INSERT INTO store_applications (user_id, shop_name, contact, description) VALUES (?, ?, ?, ?)",
      [g.user.id, a.shop_name, a.contact, a.description]
    );
    return Response.json({ id: r.insertId }, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "ส่งใบสมัครไม่สำเร็จ" }, { status: 500 });
  }
}
