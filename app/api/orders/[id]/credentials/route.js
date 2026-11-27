import { pool } from "@/lib/db";
import { requireRole } from "@/lib/guard";
import { decryptText } from "@/lib/crypto";

// ร้านเจ้าของออเดอร์ (หรือแอดมินสำหรับร้านกลาง) ดูรหัสผ่านได้เฉพาะตอนสลิปผ่านแล้ว (paid_verified)
export async function GET(_req, { params }) {
  const g = await requireRole("store", "admin");
  if (g.error) return g.error;
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "id ไม่ถูกต้อง" }, { status: 400 });

  const [rows] = await pool.execute(
    `SELECT o.roblox_username, o.roblox_password_enc, o.status, s.owner_id
       FROM orders o JOIN stores s ON s.id = o.store_id WHERE o.id = ?`,
    [id]
  );
  const o = rows[0];
  const allowed = o && (g.user.role === "admin" ? o.owner_id == null : o.owner_id === g.user.id);
  if (!allowed) return Response.json({ error: "ไม่พบออเดอร์" }, { status: 404 });
  if (o.status !== "paid_verified" || !o.roblox_password_enc)
    return Response.json({ error: "ไม่มีรหัสผ่านให้แสดง" }, { status: 409 });

  try {
    return Response.json(
      { username: o.roblox_username, password: decryptText(o.roblox_password_enc) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    console.error(e);
    return Response.json({ error: "ถอดรหัสไม่สำเร็จ" }, { status: 500 });
  }
}
