import { ORDER_STATUS } from "@/lib/orders";

// เขียน class เต็มๆ ไว้ตรงนี้ เพื่อให้ Tailwind สแกนเจอ
const TONES = {
  amber: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  blue: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  green: "border-neon-green/40 bg-neon-green/10 text-neon-green",
  red: "border-red-400/40 bg-red-400/10 text-red-300",
  gray: "border-line bg-surface-2 text-muted",
};

export default function StatusBadge({ status }) {
  const s = ORDER_STATUS[status] ?? { label: status, tone: "gray" };
  return (
    <span className={"whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium " + TONES[s.tone]}>
      {s.label}
    </span>
  );
}
