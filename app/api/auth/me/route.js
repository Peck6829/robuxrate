import { getCurrentUser } from "@/lib/guard";
import { createSession, destroySession, getSession } from "@/lib/session";
import { getSummary } from "@/lib/summary";

const EMPTY = { storePending: 0, adminPending: 0 };
const NO_STORE = { headers: { "Cache-Control": "no-store" } };

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ user: null, summary: EMPTY }, NO_STORE);

  try {
    // อ่าน role จาก DB: ถ้าแอดมินเพิ่งอนุมัติเป็นร้านค้า จะเห็นผลทันทีโดยไม่ต้องล็อกอินใหม่
    const user = await getCurrentUser();
    if (!user) {
      await destroySession();
      return Response.json({ user: null, summary: EMPTY }, NO_STORE);
    }
    if (user.role !== session.role) await createSession(user);
    return Response.json({ user, summary: await getSummary(user) }, NO_STORE);
  } catch (e) {
    console.error(e);
    // DB ล่ม: ใช้ข้อมูลจาก cookie ไปก่อน
    return Response.json({ user: session, summary: EMPTY }, NO_STORE);
  }
}
