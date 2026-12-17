import { useEffect, useRef, type ReactNode } from "react";
import type { GarmentItem } from "../types";
import { GarmentArt } from "./GarmentArt";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------- Icons (stroke icons, 24 grid) ----------
const P: Record<string, ReactNode> = {
  closet: <><path d="M4 3h16v18H4z" /><path d="M12 3v18M9.5 11v2M14.5 11v2" /></>,
  studio: <><path d="M12 3v3M12 3c-1.7 0-3 1.3-3 3" /><path d="M12 6 3 14h18z" /><path d="M5 14v6h14v-6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  looks: <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></>,
  insights: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  filter: <path d="M3 5h18M6 12h12M10 19h4" />,
  heart: <path d="M12 20s-7-4.4-9-8.6C1.6 8.2 3.6 5 6.8 5c2 0 3.4 1.1 4.2 2.4C11.8 6.1 13.2 5 15.2 5c3.2 0 5.2 3.2 3.8 6.4-2 4.2-7 8.6-7 8.6z" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  unlock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.5-2" /></>,
  shuffle: <><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></>,
  sparkle: <path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  camera: <><path d="M3 8h4l2-3h6l2 3h4v12H3z" /><circle cx="12" cy="13" r="4" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12 5 5L20 7" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  wash: <><path d="M4 4h16v16H4z" /><circle cx="12" cy="13" r="4" /><path d="M7 7h.01M10 7h.01" /></>,
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  shirt: <path d="M8 3 4 5 2 10l3 1v10h14V11l3-1-2-5-4-2a4 4 0 0 1-8 0z" />,
  download: <path d="M12 3v12m0 0-5-5m5 5 5-5M4 21h16" />,
  upload: <path d="M12 21V9m0 0-5 5m5-5 5 5M4 3h16" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeoff: <><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.4-1" /></>,
  bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V4H3v13h4" /></>,
};

export function Icon({ name, className = "w-5 h-5", fill }: { name: keyof typeof P | string; className?: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name]}
    </svg>
  );
}

export function ItemVisual({ item, className = "" }: { item: GarmentItem; className?: string }) {
  return item.image ? (
    <img src={item.image} alt={item.name} className={cx("w-full h-full object-contain", className)} loading="lazy" draggable={false} />
  ) : (
    <GarmentArt item={item} className={cx("w-full h-full", className)} />
  );
}

export function Swatch({ hex, size = "w-4 h-4", title }: { hex: string; size?: string; title?: string }) {
  return <span title={title ?? hex} className={cx("inline-block rounded-full ring-1 ring-black/15 dark:ring-white/20 shrink-0", size)} style={{ background: hex }} />;
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3.5 h-9 text-sm whitespace-nowrap transition-colors",
        active ? "bg-ink text-bg border-ink" : "border-line text-ink hover:border-ink/50",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Badge({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "accent" | "warn" | "dark" }) {
  const t = {
    plain: "bg-surface text-ink",
    accent: "bg-accent text-black",
    warn: "bg-warn/15 text-warn",
    dark: "bg-black/70 text-white backdrop-blur",
  }[tone];
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium leading-5", t)}>{children}</span>;
}

export function Button({
  children, onClick, variant = "solid", className, disabled, type = "button", title,
}: {
  children: ReactNode; onClick?: () => void; variant?: "solid" | "accent" | "ghost" | "outline" | "danger";
  className?: string; disabled?: boolean; type?: "button" | "submit"; title?: string;
}) {
  const v = {
    solid: "bg-ink text-bg hover:opacity-90",
    accent: "bg-accent text-black hover:brightness-95",
    ghost: "text-ink hover:bg-surface",
    outline: "border border-line text-ink hover:border-ink/60",
    danger: "text-warn border border-warn/40 hover:bg-warn/10",
  }[variant];
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cx("inline-flex items-center justify-center gap-2 rounded-full h-11 px-5 text-[15px] font-medium transition active:scale-[.97] disabled:opacity-40 disabled:pointer-events-none", v, className)}
    >
      {children}
    </button>
  );
}

export function IconButton({ name, label, onClick, active, className, fill }: { name: string; label: string; onClick?: () => void; active?: boolean; className?: string; fill?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={cx("inline-flex items-center justify-center w-11 h-11 rounded-full transition active:scale-90", active ? "bg-ink text-bg" : "hover:bg-surface", className)}
    >
      <Icon name={name} fill={fill} />
    </button>
  );
}

/** Bottom sheet on mobile, centred dialog on desktop */
export function Sheet({ open, onClose, title, children, wide, footer }: {
  open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setTimeout(() => ref.current?.focus(), 30);
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/45 animate-fade" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className={cx(
          "relative w-full bg-bg text-ink rounded-t-[28px] md:rounded-[28px] shadow-2xl animate-sheet outline-none flex flex-col",
          "max-h-[92dvh] md:max-h-[88dvh]",
          wide ? "md:max-w-3xl" : "md:max-w-lg",
        )}
      >
        <div className="md:hidden mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line" />
        <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-2">
          <h2 className="font-display text-2xl leading-tight">{title}</h2>
          <IconButton name="close" label="Close" onClick={onClose} />
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-5 flex-1">{children}</div>
        {footer && <div className="border-t border-line px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] flex gap-2 flex-wrap justify-end">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium text-muted mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[13px] text-muted mt-1">{hint}</span>}
    </label>
  );
}

export const inputCls = "w-full h-11 rounded-xl border border-line bg-bg px-3 text-[16px] text-ink outline-none focus:border-ink";
export const selectCls = inputCls + " appearance-none bg-[length:16px] bg-no-repeat bg-[right_12px_center] pr-9 select-chevron";

export function Segmented<T extends string>({ value, options, onChange, className }: {
  value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div className={cx("inline-flex rounded-full bg-surface p-1", className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cx("h-9 px-4 rounded-full text-sm font-medium transition inline-flex items-center gap-1.5", value === o.id ? "bg-bg text-ink shadow-sm" : "text-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex items-center justify-between gap-4 w-full min-h-11 text-left">
      <span className="text-[15px]">{label}</span>
      <span className={cx("relative w-12 h-7 rounded-full transition-colors shrink-0", on ? "bg-ink" : "bg-line")}>
        <span className={cx("absolute top-1 w-5 h-5 rounded-full bg-bg transition-all", on ? "left-6" : "left-1")} />
      </span>
    </button>
  );
}

export function Empty({ title, children, icon = "closet" }: { title: string; children?: ReactNode; icon?: string }) {
  return (
    <div className="text-center py-16 px-6">
      <div className="mx-auto w-14 h-14 rounded-full bg-surface flex items-center justify-center mb-4"><Icon name={icon} className="w-6 h-6" /></div>
      <h3 className="font-display text-2xl mb-2">{title}</h3>
      <div className="text-muted max-w-sm mx-auto">{children}</div>
    </div>
  );
}

export function fmtDate(iso?: string) {
  if (!iso) return "Never";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - dt.getTime()) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7 && days > 0) return `${days} days ago`;
  return dt.toLocaleDateString(undefined, { day: "numeric", month: "short", year: dt.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

export function daysSince(iso?: string) {
  if (!iso) return Infinity;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - new Date(y, m - 1, d).getTime()) / 86400000);
}
