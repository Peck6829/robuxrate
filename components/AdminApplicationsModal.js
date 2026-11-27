"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import Modal from "./Modal";

export default function AdminApplicationsModal({ onClose, onChanged }) {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setApps(await api("/api/admin/store-applications?status=pending"));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(app, action) {
    let note = "";
    if (action === "reject") {
      const r = prompt("เหตุผลที่ไม่อนุมัติ (ผู้สมัครจะเห็นข้อความนี้)");
      if (r === null) return;
      note = r;
    } else if (!confirm(`อนุมัติ "${app.shop_name}" ให้เป็นร้านค้า?`)) {
      return;
    }
    try {
      await api(`/api/admin/store-applications/${app.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action, note }),
      });
    } catch (e) {
      setError(e.message);
    }
    await load();
    onChanged();
  }

  return (
    <Modal title="ใบสมัครเป็นร้านค้าที่รออนุมัติ" onClose={onClose} size="xl">
      {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}

      <ul className="space-y-3">
        {loading && <li className="text-sm text-muted">กำลังโหลด...</li>}
        {!loading && apps.length === 0 && <li className="text-sm text-muted">ไม่มีใบสมัครที่รออนุมัติ</li>}
        {apps.map((a) => (
          <li key={a.id} className="rounded-xl border border-line bg-surface-2 p-4">
            <p className="font-medium">{a.shop_name}</p>
            <p className="text-xs text-muted">
              {a.email} · {new Date(a.created_at).toLocaleString("th-TH")}
            </p>
            <p className="mt-2 text-sm">ติดต่อ: {a.contact}</p>
            {a.description && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted">{a.description}</p>}
            <div className="mt-3 flex gap-2 text-sm">
              <button onClick={() => decide(a, "approve")}
                className="rounded-lg bg-neon-green px-3 py-1.5 font-semibold text-black transition hover:brightness-110">
                อนุมัติ
              </button>
              <button onClick={() => decide(a, "reject")}
                className="rounded-lg border border-red-500/40 px-3 py-1.5 text-red-300 transition hover:bg-red-500/10">
                ไม่อนุมัติ
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
