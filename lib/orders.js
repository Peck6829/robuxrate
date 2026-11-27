// ใช้ร่วมกันทั้ง client และ server
export const ORDER_STATUS = {
  pending_verification: { label: "รอร้านตรวจสลิป", tone: "amber" },
  paid_verified: { label: "ชำระแล้ว กำลังเติม", tone: "blue" },
  completed: { label: "เติมสำเร็จ", tone: "green" },
  rejected: { label: "ถูกปฏิเสธ", tone: "red" },
  cancelled: { label: "ยกเลิกแล้ว", tone: "gray" },
};

export const ACTIVE_STATUSES = ["pending_verification", "paid_verified"];
