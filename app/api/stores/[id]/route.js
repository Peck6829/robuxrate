import { pool } from "@/lib/db";
import { requireRole } from "@/lib/guard";
import { parseStore } from "@/lib/validate";

// Next 16: params เป็น Promise ต้อง await
async function getId(params) {
  const id = Number((await params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// admin แก้/ลบได้ทุกร้าน, store แก้/ลบได้เฉพาะร้านที่ตัวเองเป็นเจ้าของ
async function authorize(params) {
  const g = await requireRole("admin", "store");
  if (g.error) return { error: g.error };

  const id = await getId(params);
  if (!id) return { error: Response.json({ error: "id ไม่ถูกต้อง" }, { status: 400 }) };

  const [rows] = await pool.execute("SELECT owner_id FROM stores WHERE id = ?", [id]);
  if (rows.length === 0) return { error: Response.json({ error: "ไม่พบร้านค้า" }, { status: 404 }) };

  if (g.user.role === "store" && rows[0].owner_id !== g.user.id)
    return { error: Response.json({ error: "ไม่ใช่ร้านของคุณ" }, { status: 403 }) };

  return { id };
}

export async function PUT(req, { params }) {
  const a = await authorize(params);
  if (a.error) return a.error;

  const parsed = parseStore(await req.json().catch(() => null));
  if (parsed.error) return Response.json({ error: parsed.error }, { status: 400 });

  const s = parsed.value;
  try {
    await pool.execute(
      "UPDATE stores SET name=?, topup_type=?, rate=?, url=?, payment_info=? WHERE id=?",
      [s.name, s.topup_type, s.rate, s.url, s.payment_info, a.id]
    );
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "แก้ไขร้านค้าไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  const a = await authorize(params);
  if (a.error) return a.error;

  try {
    await pool.execute("DELETE FROM stores WHERE id = ?", [a.id]);
    return Response.json({ ok: true });
  } catch (e) {
    // ร้านที่มีประวัติคำสั่งซื้อลบจริงไม่ได้ (เก็บประวัติไว้) -> ซ่อนออกจากรายการแทน
    if (e?.code === "ER_ROW_IS_REFERENCED_2") {
      await pool.execute("UPDATE stores SET is_active = 0 WHERE id = ?", [a.id]);
      return Response.json({ ok: true, hidden: true });
    }
    console.error(e);
    return Response.json({ error: "ลบร้านค้าไม่สำเร็จ" }, { status: 500 });
  }
}
