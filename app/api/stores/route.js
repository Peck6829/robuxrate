import { pool } from "@/lib/db";
import { requireRole } from "@/lib/guard";
import { getSession } from "@/lib/session";
import { parseStore } from "@/lib/validate";

// Guest ดูได้ (ไม่ส่งช่องทางรับเงินให้คนทั่วไป ส่งเฉพาะเจ้าของร้าน/แอดมิน)
export async function GET() {
  try {
    const session = await getSession();
    const [rows] = await pool.query(
      `SELECT s.id, s.owner_id, s.name, s.topup_type, s.rate, s.url, s.payment_info, s.updated_at,
              (s.payment_info IS NOT NULL AND s.payment_info <> '') AS can_buy,
              AVG(r.rating) AS avg_rating, COUNT(r.id) AS review_count
         FROM stores s LEFT JOIN reviews r ON r.store_id = s.id
        WHERE s.is_active = 1
        GROUP BY s.id, s.owner_id, s.name, s.topup_type, s.rate, s.url, s.payment_info, s.updated_at`
    );
    const stores = rows.map(({ payment_info, owner_id, ...r }) => {
      const mine = Boolean(session) && owner_id === session.id;
      return {
        ...r,
        rate: Number(r.rate),
        can_buy: Boolean(r.can_buy),
        avg_rating: r.avg_rating == null ? null : Number(r.avg_rating),
        review_count: Number(r.review_count),
        mine,
        // ให้เฉพาะเจ้าของร้าน/แอดมินเห็น เพื่อใช้ในฟอร์มแก้ไข
        ...(mine || session?.role === "admin" ? { payment_info } : {}),
      };
    });
    return Response.json(stores, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "โหลดข้อมูลร้านค้าไม่สำเร็จ" }, { status: 500 });
  }
}

// Admin และ Store (ร้านค้าที่ได้รับอนุมัติ) เพิ่มร้านได้
export async function POST(req) {
  const g = await requireRole("admin", "store");
  if (g.error) return g.error;

  const parsed = parseStore(await req.json().catch(() => null));
  if (parsed.error) return Response.json({ error: parsed.error }, { status: 400 });

  const s = parsed.value;
  // ร้านค้าเป็นเจ้าของร้านที่ตัวเองสร้าง / แอดมินสร้างเป็นร้านกลาง (owner ว่าง)
  const ownerId = g.user.role === "store" ? g.user.id : null;
  try {
    const [r] = await pool.execute(
      "INSERT INTO stores (owner_id, name, topup_type, rate, url, payment_info) VALUES (?, ?, ?, ?, ?, ?)",
      [ownerId, s.name, s.topup_type, s.rate, s.url, s.payment_info]
    );
    return Response.json({ id: r.insertId }, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "เพิ่มร้านค้าไม่สำเร็จ" }, { status: 500 });
  }
}
