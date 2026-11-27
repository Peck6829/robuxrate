// ย่อและบีบอัดรูปสลิปก่อนอัปโหลด (ฝั่งเบราว์เซอร์เท่านั้น) ให้ไม่เกิน ~900 KB
export async function compressImage(file) {
  if (!file.type.startsWith("image/")) throw new Error("ไฟล์ต้องเป็นรูปภาพ (JPG, PNG, WEBP)");

  let bmp;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("อ่านรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG");
  }

  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();

  for (const q of [0.82, 0.65, 0.5, 0.35]) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", q));
    if (blob && blob.size <= 900_000) return new File([blob], "slip.jpg", { type: "image/jpeg" });
  }
  throw new Error("รูปใหญ่เกินไป ลองครอปเฉพาะส่วนสลิปแล้วอัปโหลดใหม่");
}
