"use client";

import Image from "next/image";

const ROLE_BADGE = {
  admin: ["ADMIN", "border-neon-green/50 bg-neon-green/10 text-neon-green"],
  store: ["STORE", "border-neon-purple/50 bg-neon-purple/10 text-neon-purple"],
};

function NavButton({ onClick, children, badge = 0 }) {
  return (
    <button
      onClick={onClick}
      className="relative rounded-lg border border-line px-3 py-1.5 text-muted transition hover:border-neon-purple hover:text-white"
    >
      {children}
      {badge > 0 && (
        <span className="absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full bg-neon-green px-1 text-center text-[11px] font-bold leading-[18px] text-black">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </button>
  );
}

export default function Header({
  user,
  activeOrders,
  summary,
  onLogin,
  onRegister,
  onLogout,
  onOrders,
  onApply,
  onDashboard,
  onAdmin,
}) {
  const badge = user ? ROLE_BADGE[user.role] : null;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ink/80 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <a href="#" className="font-display flex items-center gap-2.5 text-xl font-bold tracking-tight">
          <Image src="/logo-mark.svg" alt="" width={36} height={36} priority />
          <span>
            Robux<span className="text-neon-purple">Rate</span>{" "}
            <span className="text-neon-green">TH</span>
          </span>
        </a>

        <nav className="flex flex-wrap items-center gap-2 text-sm">
          {user ? (
            <>
              <span className="hidden max-w-[180px] truncate text-muted lg:inline">{user.email}</span>
              {badge && (
                <span className={"rounded-full border px-2 py-0.5 text-xs " + badge[1]}>{badge[0]}</span>
              )}

              <NavButton onClick={onOrders} badge={activeOrders}>คำสั่งซื้อ</NavButton>

              {user.role === "user" && <NavButton onClick={onApply}>สมัครเป็นร้านค้า</NavButton>}
              {(user.role === "store" || user.role === "admin") && (
                <NavButton onClick={onDashboard} badge={summary.storePending}>
                  {user.role === "admin" ? "ออเดอร์ทุกร้าน" : "แดชบอร์ดร้าน"}
                </NavButton>
              )}
              {user.role === "admin" && (
                <NavButton onClick={onAdmin} badge={summary.adminPending}>ใบสมัครร้านค้า</NavButton>
              )}

              <button
                onClick={onLogout}
                className="rounded-lg px-3 py-1.5 text-muted transition hover:text-white"
              >
                ออกจากระบบ
              </button>
            </>
          ) : (
            <>
              <button onClick={onLogin} className="px-3 py-1.5 text-muted transition hover:text-white">
                Login
              </button>
              <button
                onClick={onRegister}
                className="rounded-lg bg-neon-purple px-4 py-1.5 font-semibold text-white transition hover:brightness-110 glow-purple"
              >
                Register
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
