"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { ACTIVE_STATUSES } from "@/lib/orders";
import Header from "./Header";
import HeroBackground from "./HeroBackground";
import Calculator from "./Calculator";
import FilterTabs from "./FilterTabs";
import StoresTable from "./StoresTable";
import AuthModal from "./AuthModal";
import StoreFormModal from "./StoreFormModal";
import ReviewsModal from "./ReviewsModal";
import BuyModal from "./BuyModal";
import MyOrdersModal from "./MyOrdersModal";
import ApplyStoreModal from "./ApplyStoreModal";
import StoreDashboardModal from "./StoreDashboardModal";
import AdminApplicationsModal from "./AdminApplicationsModal";

const NO_SUMMARY = { storePending: 0, adminPending: 0 };
const TOAST_STYLE = {
  success: "border-neon-green/50 text-neon-green",
  info: "border-sky-400/50 text-sky-300",
  error: "border-red-400/50 text-red-300",
};

export default function App() {
  const [user, setUser] = useState(null);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [type, setType] = useState("all");
  const [authMode, setAuthMode] = useState(null); // null | "login" | "register"
  const [editing, setEditing] = useState(null); // null | {} (เพิ่มใหม่) | store (แก้ไข)
  const [reviewingId, setReviewingId] = useState(null); // id ร้านที่กำลังดูรีวิว
  const [buyingId, setBuyingId] = useState(null); // id ร้านที่กำลังสั่งซื้อ
  const [panel, setPanel] = useState(null); // null | "orders" | "apply" | "dashboard" | "admin"
  const [activeOrders, setActiveOrders] = useState(0);
  const [summary, setSummary] = useState(NO_SUMMARY);
  const [toasts, setToasts] = useState([]);

  const prevOrders = useRef(null); // Map(orderId -> status) ใช้จับว่าสถานะเปลี่ยนเมื่อไหร่
  const roleRef = useRef(null);
  const toastId = useRef(0);

  const pushToast = useCallback((text, tone = "info") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 9000);
  }, []);

  const loadStores = useCallback(async () => {
    try {
      setStores(await api("/api/stores"));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStores();
    api("/api/auth/me")
      .then((d) => setUser(d.user))
      .catch(() => {});
  }, [loadStores]);

  useEffect(() => {
    roleRef.current = user?.role ?? null;
  }, [user]);

  // เช็กทุก 15 วินาทีตอนล็อกอินอยู่: role ใหม่, ตัวเลขแจ้งเตือน, และสถานะออเดอร์ของฉัน
  const checkUpdates = useCallback(async () => {
    try {
      const [me, orders] = await Promise.all([api("/api/auth/me"), api("/api/orders")]);

      if (!me.user) return setUser(null);
      if (roleRef.current && me.user.role !== roleRef.current) {
        if (me.user.role === "store") pushToast("แอดมินอนุมัติแล้ว! บัญชีของคุณเป็นร้านค้าแล้ว", "success");
        setUser(me.user);
        loadStores();
      }
      setSummary(me.summary ?? NO_SUMMARY);

      const prev = prevOrders.current;
      if (prev) {
        for (const o of orders) {
          const was = prev.get(o.id);
          if (!was || was === o.status) continue;
          if (o.status === "completed")
            pushToast(`ออเดอร์ #${o.id} จาก ${o.store_name} เติมสำเร็จแล้ว 🎉`, "success");
          else if (o.status === "paid_verified")
            pushToast(`ร้านยืนยันสลิปออเดอร์ #${o.id} แล้ว กำลังเติม Robux`, "info");
          else if (o.status === "rejected")
            pushToast(`ออเดอร์ #${o.id} ถูกร้านปฏิเสธ ดูเหตุผลในเมนูคำสั่งซื้อ`, "error");
        }
      }
      prevOrders.current = new Map(orders.map((o) => [o.id, o.status]));
      setActiveOrders(orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).length);
    } catch {
      // เครือข่ายสะดุดชั่วคราว ลองใหม่รอบหน้า
    }
  }, [pushToast, loadStores]);

  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) return;
    checkUpdates();
    const t = setInterval(checkUpdates, 15000);
    return () => clearInterval(t);
  }, [userId, checkUpdates]);

  const filtered = useMemo(
    () => (type === "all" ? stores : stores.filter((s) => s.topup_type === type)),
    [stores, type]
  );

  const isAdmin = user?.role === "admin";
  const isStore = user?.role === "store";
  const canManage = isAdmin || isStore;
  const canEdit = (s) => isAdmin || (isStore && s.mine);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    prevOrders.current = null;
    setUser(null);
    setActiveOrders(0);
    setSummary(NO_SUMMARY);
    setPanel(null);
    loadStores(); // รีเฟรชเพื่อซ่อนข้อมูลที่เห็นเฉพาะเจ้าของร้าน
  }

  async function removeStore(store) {
    if (!confirm(`ลบร้าน "${store.name}" ใช่หรือไม่?`)) return;
    try {
      const r = await api(`/api/stores/${store.id}`, { method: "DELETE" });
      if (r.hidden) pushToast("ร้านนี้มีประวัติออเดอร์ จึงซ่อนออกจากรายการแทนการลบ", "info");
      await loadStores();
    } catch (e) {
      alert(e.message);
    }
  }

  const reviewing = reviewingId && stores.find((s) => s.id === reviewingId);
  const buying = buyingId && stores.find((s) => s.id === buyingId);

  return (
    <>
      <Header
        user={user}
        activeOrders={activeOrders}
        summary={summary}
        onLogin={() => setAuthMode("login")}
        onRegister={() => setAuthMode("register")}
        onLogout={logout}
        onOrders={() => setPanel("orders")}
        onApply={() => setPanel("apply")}
        onDashboard={() => setPanel("dashboard")}
        onAdmin={() => setPanel("admin")}
      />

      <HeroBackground />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-6">
        <section className="mb-10 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
          <div className="pt-2">
            <p className="mb-3 inline-block rounded-full border border-neon-purple/40 bg-neon-purple/10 px-3 py-1 text-xs font-medium text-neon-purple">
              เปรียบเทียบเรทเติม Robux
            </p>
            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              หาร้านเติม Robux <br />
              <span className="text-neon-green text-glow-green">คุ้มที่สุด</span> ในไทย
            </h1>
            <p className="mt-4 max-w-md text-muted">
              ดูเรทจากหลายร้านในที่เดียว กรองตามรูปแบบการเติม และคำนวณว่าเงินบาทของคุณได้ Robux เท่าไหร่
            </p>
            <Image
              src="/hero.svg"
              alt="ภาพประกอบ: เพชรและกราฟเรทที่เพิ่มขึ้น"
              width={480}
              height={340}
              priority
              className="mt-4 hidden w-full max-w-xs sm:block"
            />
          </div>
          <Calculator stores={filtered} />
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <FilterTabs value={type} onChange={setType} />
            {canManage && (
              <button
                onClick={() => setEditing({})}
                className="rounded-lg bg-neon-green px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110 glow-green"
              >
                + เพิ่มร้านค้า
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          <StoresTable
            stores={filtered}
            loading={loading}
            canEdit={canEdit}
            onEdit={setEditing}
            onDelete={removeStore}
            onReview={(s) => setReviewingId(s.id)}
            onBuy={(s) => setBuyingId(s.id)}
          />
        </section>
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        RobuxRate TH · โครงงานวิชา DIT204 · ราคาเป็นข้อมูลอ้างอิง โปรดตรวจสอบกับร้านก่อนสั่งซื้อ
      </footer>

      {authMode && (
        <AuthModal
          initialMode={authMode}
          onClose={() => setAuthMode(null)}
          onSuccess={(u) => {
            setUser(u);
            setAuthMode(null);
            loadStores();
          }}
        />
      )}

      {/* ดึงร้านจาก state ล่าสุดเสมอ เพื่อให้คะแนนเฉลี่ยในหัว modal อัปเดตหลังรีวิว */}
      {reviewing && (
        <ReviewsModal
          store={reviewing}
          user={user}
          onClose={() => setReviewingId(null)}
          onChanged={loadStores}
          onLogin={() => {
            setReviewingId(null);
            setAuthMode("login");
          }}
        />
      )}

      {buying && (
        <BuyModal
          store={buying}
          user={user}
          onClose={() => setBuyingId(null)}
          onLogin={() => {
            setBuyingId(null);
            setAuthMode("login");
          }}
          onSubmitted={checkUpdates}
        />
      )}

      {panel === "orders" && <MyOrdersModal onClose={() => setPanel(null)} onChanged={checkUpdates} />}
      {panel === "apply" && <ApplyStoreModal onClose={() => setPanel(null)} onSubmitted={checkUpdates} />}
      {panel === "dashboard" && canManage && (
        <StoreDashboardModal isAdmin={isAdmin} onClose={() => setPanel(null)} onChanged={checkUpdates} />
      )}
      {panel === "admin" && isAdmin && (
        <AdminApplicationsModal onClose={() => setPanel(null)} onChanged={checkUpdates} />
      )}

      {editing && canManage && (
        <StoreFormModal
          store={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await loadStores();
          }}
        />
      )}

      {/* แจ้งเตือนเมื่อสถานะออเดอร์เปลี่ยน */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,360px)] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={"pointer-events-auto rounded-xl border bg-surface p-3 text-sm shadow-lg " + TOAST_STYLE[t.tone]}
          >
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}
