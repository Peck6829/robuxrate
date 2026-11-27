import { pool } from "./db";

// ตัวเลขแจ้งเตือนบนเมนู: ออเดอร์ที่รอร้านตรวจ (ร้านค้า/แอดมิน) และใบสมัครที่รออนุมัติ (แอดมิน)
export async function getSummary(user) {
  const summary = { storePending: 0, adminPending: 0 };

  if (user.role === "store") {
    const [[r]] = await pool.execute(
      `SELECT COUNT(*) AS c FROM orders o JOIN stores s ON s.id = o.store_id
        WHERE s.owner_id = ? AND o.status = 'pending_verification'`,
      [user.id]
    );
    summary.storePending = Number(r.c);
  }

  if (user.role === "admin") {
    const [[o]] = await pool.query("SELECT COUNT(*) AS c FROM orders WHERE status = 'pending_verification'");
    const [[a]] = await pool.query("SELECT COUNT(*) AS c FROM store_applications WHERE status = 'pending'");
    summary.storePending = Number(o.c);
    summary.adminPending = Number(a.c);
  }

  return summary;
}
