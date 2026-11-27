"use client";

import { useEffect, useState } from "react";
import { api, apiForm } from "@/lib/api-client";
import { compressImage } from "@/lib/image-client";
import { TOPUP_TYPES } from "@/lib/types";
import Modal, { inputClass } from "./Modal";

const nf = new Intl.NumberFormat("th-TH");

export default function BuyModal({ store, user, onClose, onLogin, onSubmitted }) {
  const [payment, setPayment] = useState(null);
  const [thb, setThb] = useState("100");
  const [slip, setSlip] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const canBuy = Boolean(user) && !store.mine;

  // ช่องทางรับเงินของร้าน (ให้เฉพาะผู้ล็อกอินแล้ว)
  useEffect(() => {
    if (!canBuy) return;
    api(`/api/stores/${store.id}/payment`)
      .then(setPayment)
      .catch((e) => setError(e.message));
  }, [canBuy, store.id]);

  // คืนหน่วยความจำรูป preview
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const isIdPass = store.topup_type === "id_pass";
  const isGroup = store.topup_type === "username_group";
  const amount = Number(thb) || 0;
  const robux = Math.floor(amount * store.rate);

  async function pickFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const compressed = await compressImage(file);
      setSlip(compressed);
      setPreview(URL.createObjectURL(compressed));
    } catch (err) {
      setSlip(null);
      setPreview("");
      setError(err.message);
      e.target.value = "";
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!slip) return setError("กรุณาแนบสลิปการโอนเงิน");
    const f = new FormData(e.currentTarget);
    f.set("store_id", String(store.id));
    f.set("thb_amount", String(amount));
    f.set("slip", slip);

    setBusy(true);
    setError("");
    try {
      const res = await apiForm("/api/orders", f);
      setDone(res);
      onSubmitted();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // ----- แสดงผล -----
  if (!user) {
    return (
      <Modal title={`สั่งซื้อจาก ${store.name}`} onClose={onClose}>
        <p className="mb-4 text-sm text-muted">เข้าสู่ระบบก่อนสั่งซื้อ เพื่อให้ติดตามสถานะออเดอร์ได้</p>
        <button
          onClick={onLogin}
          className="w-full rounded-lg bg-neon-purple py-2.5 font-semibold text-white transition hover:brightness-110"
        >
          เข้าสู่ระบบ
        </button>
      </Modal>
    );
  }

  if (store.mine) {
    return (
      <Modal title={`สั่งซื้อจาก ${store.name}`} onClose={onClose}>
        <p className="text-sm text-muted">นี่คือร้านของคุณ ไม่สามารถสั่งซื้อจากร้านตัวเองได้</p>
      </Modal>
    );
  }

  if (store.topup_type === "gift_card") {
    return (
      <Modal title={`สั่งซื้อจาก ${store.name}`} onClose={onClose}>
        <p className="mb-4 text-sm text-muted">
          ร้านนี้ขายแบบกิฟต์การ์ด/โค้ด กรุณาสั่งซื้อและชำระเงินที่เว็บของร้านโดยตรง
        </p>
        {store.url ? (
          <a href={store.url} target="_blank" rel="noopener noreferrer"
            className="block w-full rounded-lg bg-neon-green py-2.5 text-center font-semibold text-black transition hover:brightness-110">
            ไปที่ร้านค้า ↗
          </a>
        ) : (
          <p className="text-sm text-amber-200">ร้านนี้ยังไม่ได้ระบุลิงก์</p>
        )}
      </Modal>
    );
  }

  if (done) {
    return (
      <Modal title="ส่งออเดอร์แล้ว" onClose={onClose}>
        <div className="space-y-3 text-sm">
          <p className="text-neon-green">ส่งสลิปให้ร้านเรียบร้อย (ออเดอร์ #{done.id})</p>
          <p className="text-muted">
            ร้านจะตรวจสลิปและเติม {nf.format(done.robux_amount)} R$ ให้ชื่อผู้ใช้ที่คุณระบุ
            สถานะจะอัปเดตในเมนู &quot;คำสั่งซื้อ&quot; และมีแจ้งเตือนเมื่อเติมสำเร็จ
          </p>
          <button
            onClick={onClose}
            className="w-full rounded-lg bg-neon-purple py-2.5 font-semibold text-white transition hover:brightness-110"
          >
            ตกลง
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={`สั่งซื้อจาก ${store.name}`} onClose={onClose} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-xl border border-line bg-surface-2 p-3 text-sm">
          <p className="text-muted">
            {TOPUP_TYPES[store.topup_type]} · เรท <span className="font-mono text-neon-green">{store.rate.toFixed(2)}</span> R$/฿
          </p>
          <p className="mt-2 text-xs text-muted">โอนเงินไปที่ (ตามที่ร้านระบุ)</p>
          <p className="mt-1 whitespace-pre-wrap break-words font-medium">
            {payment ? payment.payment_info : "กำลังโหลด..."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="thb" className="mb-1 block text-xs text-muted">ยอดที่โอน (บาท)</label>
            <input id="thb" type="number" min="10" max="50000" step="0.01" required value={thb}
              onChange={(e) => setThb(e.target.value)} className={inputClass} />
            <p className="mt-1 text-xs text-muted">
              จะได้ <span className="font-mono text-neon-green">{nf.format(robux)}</span> Robux
            </p>
          </div>
          <div>
            <label htmlFor="roblox_username" className="mb-1 block text-xs text-muted">
              {isGroup ? "ชื่อผู้ใช้ หรือ ชื่อ/ลิงก์กลุ่ม Roblox" : "ชื่อผู้ใช้ (Username) Roblox"}
            </label>
            <input id="roblox_username" name="roblox_username" required
              {...(isGroup
                ? { minLength: 3, maxLength: 50, placeholder: "เช่น Player_123 หรือ ชื่อกลุ่ม" }
                : { pattern: "@?[A-Za-z0-9_]{3,20}", title: "ตัวอักษรอังกฤษ ตัวเลข หรือ _ ยาว 3-20 ตัว", placeholder: "เช่น Player_123" })}
              className={inputClass} />
          </div>
        </div>

        {isIdPass && (
          <div>
            <label htmlFor="roblox_password" className="mb-1 block text-xs text-muted">รหัสผ่านบัญชี Roblox</label>
            <input id="roblox_password" name="roblox_password" type="password" required minLength={6} maxLength={64}
              autoComplete="new-password" className={inputClass} />
          </div>
        )}

        <div>
          <label htmlFor="contact" className="mb-1 block text-xs text-muted">ช่องทางติดต่อ (LINE / Discord ไม่บังคับ)</label>
          <input id="contact" name="contact" maxLength={100} className={inputClass} />
        </div>
        <div>
          <label htmlFor="note" className="mb-1 block text-xs text-muted">หมายเหตุถึงร้าน (ไม่บังคับ)</label>
          <input id="note" name="note" maxLength={255} className={inputClass} />
        </div>

        <div>
          <label htmlFor="slip" className="mb-1 block text-xs text-muted">แนบสลิปการโอนเงิน</label>
          <input id="slip" type="file" accept="image/png,image/jpeg,image/webp" onChange={pickFile}
            className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-neon-purple file:px-3 file:py-2 file:font-semibold file:text-white" />
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="ตัวอย่างสลิป" className="mt-3 max-h-56 rounded-lg border border-line" />
          )}
        </div>

        {isIdPass ? (
          <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
            ⚠ ร้านแบบ ID-Pass ต้องใช้รหัสผ่านเพื่อเข้าเติม รหัสผ่านจะถูกเข้ารหัสก่อนบันทึก
            ร้านเห็นได้หลังตรวจสลิปผ่านเท่านั้น และถูกลบทิ้งอัตโนมัติเมื่อออเดอร์จบ
            ควรใช้บัญชีที่ไม่ใช่บัญชีหลัก และเปลี่ยนรหัสผ่านหลังเติมเสร็จ
          </p>
        ) : (
          <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
            ⚠ ห้ามกรอกรหัสผ่านบัญชี Roblox ลงในเว็บนี้ สำหรับรูปแบบนี้ไม่จำเป็นต้องใช้รหัสผ่าน
          </p>
        )}

        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

        <button type="submit" disabled={busy || !payment}
          className="w-full rounded-lg bg-neon-green py-2.5 font-semibold text-black transition hover:brightness-110 disabled:opacity-50 glow-green">
          {busy ? "กำลังส่ง..." : "ส่งสลิปให้ร้านตรวจสอบ"}
        </button>
      </form>
    </Modal>
  );
}
