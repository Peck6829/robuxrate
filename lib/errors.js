// ตอบ 500 พร้อมสาเหตุจริงของ DB เฉพาะตอนรันในเครื่อง (dev) เพื่อช่วยดีบั๊ก
// ตอน production จะไม่ส่งรายละเอียดออกไป
export function serverError(e, message) {
  console.error(e);
  const detail = process.env.NODE_ENV !== "production" ? [e?.code, e?.message].filter(Boolean).join(": ") : undefined;
  return Response.json({ error: message, detail }, { status: 500 });
}
