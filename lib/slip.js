// จำกัด 1 MB (MySQL ของ XAMPP มักตั้ง max_allowed_packet ไว้ต่ำ) ฝั่ง client จะย่อรูปให้ก่อนส่ง
export const MAX_SLIP_BYTES = 1_000_000;

// ตรวจชนิดไฟล์จาก "ไบต์แรกของไฟล์" ไม่เชื่อ Content-Type ที่ client ส่งมา
export function detectImageMime(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP")
    return "image/webp";
  return null;
}
