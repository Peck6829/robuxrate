"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import Modal, { inputClass } from "./Modal";

const STATUS_TEXT = {
  pending: "รอแอดมินอนุมัติ",
  approved: "อนุมัติแล้ว",
  rejected: "ไม่ผ่านการอนุมัติ",
};

export default function ApplyStoreModal({ onClose, onSubmitted }) {
  const [application, setApplication] = useState(undefined); // undefined = กำลังโหลด
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setApplication((await api("/api/store-applications")).application);
    } catch (e) {
      setError(e.message);
      setApplication(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/store-applications", {
        method: "POST",
        body: JSON.stringify({
          shop_name: f.get("shop_name"),
          contact: f.get("contact"),
          description: f.get("description"),
        }),
      });
      await load();
      onSubmitted();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const pending = application?.status === "pending";

  return (
    <Modal title="สมัครเป็นร้านค้า" onClose={onClose} size="lg">
      {application === undefined && <p className="text-sm text-muted">กำลังโหลด...</p>}

      {application && (
        <div className="mb-4 rounded-xl border border-line bg-surface-2 p-3 text-sm">
          <p>
            ใบสมัครล่าสุด: <span className="font-medium">{application.shop_name}</span>
          </p>
          <p className={application.status === "rejected" ? "text-red-300" : pending ? "text-amber-300" : "text-neon-green"}>
            สถานะ: {STATUS_TEXT[application.status]}
          </p>
          {application.admin_note && <p className="mt-1 text-muted">หมายเหตุจากแอดมิน: {application.admin_note}</p>}
        </div>
      )}

      {application !== undefined && !pending && (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-muted">
            กรอกข้อมูลร้านเพื่อส่งให้แอดมินพิจารณา เมื่ออนุมัติแล้วบัญชีของคุณจะเป็นร้านค้า
            เพิ่มร้านและรับออเดอร์ผ่านแดชบอร์ดได้
          </p>
          <div>
            <label htmlFor="shop_name" className="mb-1 block text-xs text-muted">ชื่อร้าน</label>
            <input id="shop_name" name="shop_name" required minLength={2} maxLength={100} className={inputClass} />
          </div>
          <div>
            <label htmlFor="contact" className="mb-1 block text-xs text-muted">ช่องทางติดต่อ (LINE / Facebook / เบอร์โทร)</label>
            <input id="contact" name="contact" required minLength={3} maxLength={100} className={inputClass} />
          </div>
          <div>
            <label htmlFor="description" className="mb-1 block text-xs text-muted">รายละเอียดร้าน / ลิงก์รีวิวร้านเดิม (ไม่บังคับ)</label>
            <textarea id="description" name="description" rows={3} maxLength={500} className={inputClass} />
          </div>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          <button type="submit" disabled={busy}
            className="w-full rounded-lg bg-neon-purple py-2.5 font-semibold text-white transition hover:brightness-110 disabled:opacity-50 glow-purple">
            {busy ? "กำลังส่ง..." : "ส่งใบสมัครให้แอดมิน"}
          </button>
        </form>
      )}

      {pending && <p className="text-sm text-muted">ใบสมัครอยู่ระหว่างพิจารณา เมื่ออนุมัติแล้วจะมีแจ้งเตือนในหน้านี้</p>}
    </Modal>
  );
}
