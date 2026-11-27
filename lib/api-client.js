// helper ฝั่ง client สำหรับเรียก REST API
async function parse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "เกิดข้อผิดพลาด กรุณาลองใหม่");
  return data;
}

export async function api(url, options = {}) {
  const res = await fetch(url, {
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  return parse(res);
}

// ส่งไฟล์ (multipart) ห้ามตั้ง Content-Type เอง เบราว์เซอร์จะใส่ boundary ให้
export async function apiForm(url, formData) {
  const res = await fetch(url, { method: "POST", cache: "no-store", body: formData });
  return parse(res);
}
