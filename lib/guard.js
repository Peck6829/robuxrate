import { pool } from "./db";
import { getSession } from "./session";

// อ่านผู้ใช้จาก DB ทุกครั้ง (ไม่เชื่อ role ใน cookie) เพื่อให้ role ที่เปลี่ยน/ถูกถอนมีผลทันที
export async function getCurrentUser() {
  const s = await getSession();
  if (!s) return null;
  const [rows] = await pool.execute("SELECT id, email, role FROM users WHERE id = ? LIMIT 1", [s.id]);
  return rows[0] ?? null;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) return { error: Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 }) };
  return { user };
}

// ใช้ใน API: const g = await requireRole("admin","store"); if (g.error) return g.error;
export async function requireRole(...roles) {
  const g = await requireUser();
  if (g.error) return g;
  if (!roles.includes(g.user.role))
    return { error: Response.json({ error: "ไม่มีสิทธิ์ใช้งานส่วนนี้" }, { status: 403 }) };
  return g;
}

export const requireAdmin = () => requireRole("admin");
