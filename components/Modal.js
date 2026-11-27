"use client";

import { useEffect } from "react";

const SIZES = { sm: "max-w-sm", lg: "max-w-lg", xl: "max-w-3xl" };

// size: "sm" | "lg" | "xl"  (wide = "lg" เพื่อให้ของเดิมยังใช้ได้)
export default function Modal({ title, onClose, children, wide = false, size }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const width = SIZES[size ?? (wide ? "lg" : "sm")];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={
          "max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-neon-purple/40 bg-surface p-6 glow-purple " +
          width
        }
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="ปิด" className="text-muted transition hover:text-white">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg border border-line bg-ink px-3 py-2.5 text-sm outline-none transition focus:border-neon-purple";
