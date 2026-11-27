"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import Modal from "./Modal";
import StatusBadge from "./StatusBadge";

const nf = new Intl.NumberFormat("th-TH");

export default function MyOrdersModal({ onClose, onChanged }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setOrders(await api("/api/orders"));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // รีเฟรชอัตโนมัติทุก 10 วินาที เพื่อให้เห็นสถานะที่ร้านอัปเดต
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  async function cancel(order) {
    if (!confirm(`ยกเลิกออเดอร์ #${order.id} ใช่หรือไม่?`)) return;
    try {
      await api(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ action: "cancel" }) });
      await load();
      onChanged();
    } catch (e) {
      setError(e.message);
      load();
    }
  }

  return (
    <Modal title="คำสั่งซื้อของฉัน" onClose={onClose} size="xl">
      {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}

      <ul className="space-y-3">
        {loading && <li className="text-sm text-muted">กำลังโหลด...</li>}
        {!loading && orders.length === 0 && (
          <li className="text-sm text-muted">ยังไม่มีคำสั่งซื้อ กดปุ่ม &quot;ซื้อ&quot; ที่ร้านในตารางเพื่อเริ่มสั่งซื้อ</li>
        )}
        {orders.map((o) => (
          <li key={o.id} className="rounded-xl border border-line bg-surface-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">
                  #{o.id} · {o.store_name}
                </p>
                <p className="text-xs text-muted">{new Date(o.created_at).toLocaleString("th-TH")}</p>
              </div>
              <StatusBadge status={o.status} />
            </div>

            <p className="mt-2 text-sm">
              ฿{nf.format(o.thb_amount)} → <span className="font-mono text-neon-green">{nf.format(o.robux_amount)} R$</span>{" "}
              <span className="text-muted">· ให้ @{o.roblox_username}</span>
            </p>

            {o.status === "rejected" && o.reject_reason && (
              <p className="mt-2 rounded-lg bg-red-500/10 p-2 text-sm text-red-300">เหตุผลจากร้าน: {o.reject_reason}</p>
            )}
            {o.status === "completed" && (
              <p className="mt-2 rounded-lg bg-neon-green/10 p-2 text-sm text-neon-green">
                ร้านเติม Robux ให้เรียบร้อยแล้ว 🎉
              </p>
            )}

            <div className="mt-3 flex gap-2 text-xs">
              <a href={`/api/orders/${o.id}/slip`} target="_blank" rel="noopener noreferrer"
                className="rounded-lg border border-line px-3 py-1 transition hover:border-neon-purple">
                ดูสลิป
              </a>
              {o.status === "pending_verification" && (
                <button onClick={() => cancel(o)}
                  className="rounded-lg border border-red-500/40 px-3 py-1 text-red-300 transition hover:bg-red-500/10">
                  ยกเลิกออเดอร์
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
