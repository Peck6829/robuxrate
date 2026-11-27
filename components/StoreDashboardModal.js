"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api-client";
import Modal from "./Modal";
import StatusBadge from "./StatusBadge";

const nf = new Intl.NumberFormat("th-TH");

const TABS = [
  ["pending_verification", "รอตรวจสลิป"],
  ["paid_verified", "กำลังเติม"],
  ["completed", "เติมสำเร็จ"],
  ["all", "ทั้งหมด"],
];

export default function StoreDashboardModal({ isAdmin, onClose, onChanged }) {
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("pending_verification");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setOrders(await api("/api/store/orders"));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // ออเดอร์ใหม่เด้งเข้าอัตโนมัติ (รีเฟรชทุก 10 วินาที)
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: orders.length };
    for (const o of orders) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const shown = tab === "all" ? orders : orders.filter((o) => o.status === tab);

  async function act(order, action, reason) {
    try {
      await api(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ action, reason }) });
    } catch (e) {
      setError(e.message);
    }
    await load();
    onChanged();
  }

  const [creds, setCreds] = useState({}); // orderId -> {username,password}
  async function reveal(order) {
    try {
      const c = await api(`/api/orders/${order.id}/credentials`);
      setCreds((x) => ({ ...x, [order.id]: c }));
    } catch (e) {
      setError(e.message);
    }
  }

  function reject(order) {
    const reason = prompt("เหตุผลที่ปฏิเสธ (ลูกค้าจะเห็นข้อความนี้) เช่น ยอดเงินไม่ตรง / สลิปไม่ถูกต้อง");
    if (reason && reason.trim()) act(order, "reject", reason.trim());
  }

  function complete(order) {
    if (confirm(`ยืนยันว่าเติม ${nf.format(order.robux_amount)} R$ ให้ @${order.roblox_username} เรียบร้อยแล้ว?`))
      act(order, "complete");
  }

  return (
    <Modal title={isAdmin ? "ออเดอร์ทุกร้าน (แอดมิน)" : "แดชบอร์ดร้านค้า"} onClose={onClose} size="xl">
      <div role="tablist" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={"rounded-full border px-3 py-1 text-sm transition " +
              (tab === key ? "border-neon-purple bg-neon-purple/20 text-white" : "border-line text-muted hover:text-white")}>
            {label} <span className="font-mono text-xs">({counts[key] ?? 0})</span>
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}

      <ul className="space-y-3">
        {loading && <li className="text-sm text-muted">กำลังโหลด...</li>}
        {!loading && shown.length === 0 && <li className="text-sm text-muted">ไม่มีออเดอร์ในหมวดนี้</li>}

        {shown.map((o) => (
          <li key={o.id} className="grid gap-4 rounded-xl border border-line bg-surface-2 p-4 sm:grid-cols-[1fr_140px]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">#{o.id}</p>
                {isAdmin && <span className="text-xs text-muted">· {o.store_name}</span>}
                <StatusBadge status={o.status} />
              </div>
              <p className="mt-1 text-xs text-muted">{new Date(o.created_at).toLocaleString("th-TH")}</p>

              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex gap-2">
                  <dt className="w-28 shrink-0 text-muted">ยอดที่ต้องได้รับ</dt>
                  <dd className="font-mono font-semibold">฿{nf.format(o.thb_amount)}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-28 shrink-0 text-muted">ต้องเติม</dt>
                  <dd className="font-mono text-neon-green">{nf.format(o.robux_amount)} R$</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-28 shrink-0 text-muted">{o.topup_type === "username_group" ? "ผู้ใช้/กลุ่ม" : "ผู้ใช้ Roblox"}</dt>
                  <dd className="break-all">@{o.roblox_username}</dd>
                </div>
                {o.has_credentials && o.status === "paid_verified" && (
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-muted">รหัสผ่าน</dt>
                    <dd>
                      {creds[o.id] ? (
                        <span className="break-all font-mono text-amber-200">{creds[o.id].password}</span>
                      ) : (
                        <button onClick={() => reveal(o)} className="rounded border border-line px-2 py-0.5 text-xs hover:border-neon-purple">
                          แสดงรหัสผ่าน
                        </button>
                      )}
                    </dd>
                  </div>
                )}
                {o.has_credentials && o.status === "pending_verification" && (
                  <p className="text-xs text-muted">ออเดอร์นี้มีรหัสผ่าน จะแสดงหลังกด &quot;สลิปถูกต้อง&quot;</p>
                )}
                {o.contact && (
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-muted">ติดต่อ</dt>
                    <dd className="break-words">{o.contact}</dd>
                  </div>
                )}
                {o.note && (
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-muted">หมายเหตุ</dt>
                    <dd className="break-words">{o.note}</dd>
                  </div>
                )}
                <div className="flex gap-2">
                  <dt className="w-28 shrink-0 text-muted">บัญชีผู้ซื้อ</dt>
                  <dd className="text-muted">{o.buyer}</dd>
                </div>
              </dl>

              {o.reject_reason && <p className="mt-2 text-sm text-red-300">เหตุผลที่ปฏิเสธ: {o.reject_reason}</p>}

              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                {o.status === "pending_verification" && (
                  <>
                    <button onClick={() => act(o, "verify")}
                      className="rounded-lg bg-neon-green px-3 py-1.5 font-semibold text-black transition hover:brightness-110">
                      สลิปถูกต้อง
                    </button>
                    <button onClick={() => reject(o)}
                      className="rounded-lg border border-red-500/40 px-3 py-1.5 text-red-300 transition hover:bg-red-500/10">
                      ปฏิเสธ
                    </button>
                  </>
                )}
                {o.status === "paid_verified" && (
                  <button onClick={() => complete(o)}
                    className="rounded-lg bg-neon-purple px-3 py-1.5 font-semibold text-white transition hover:brightness-110">
                    เติมเสร็จแล้ว
                  </button>
                )}
              </div>
            </div>

            {/* สลิป: กดเพื่อเปิดดูเต็มในแท็บใหม่ ตรวจยอดให้ตรงกับ "ยอดที่ต้องได้รับ" */}
            <a href={`/api/orders/${o.id}/slip`} target="_blank" rel="noopener noreferrer" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/orders/${o.id}/slip`} alt={`สลิปออเดอร์ #${o.id}`} loading="lazy"
                className="h-44 w-full rounded-lg border border-line bg-ink object-contain" />
              <span className="mt-1 block text-center text-xs text-muted">กดเพื่อขยาย</span>
            </a>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
