import Link from "next/link";
import { scoreTone } from "@/lib/seo";

export function PageHeading({ title, action, children }: { title: string; action?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <div className="wpa-heading">
      <h1>{title}</h1>
      {action && (
        <Link href={action.href} className="wpa-btn">
          {action.label}
        </Link>
      )}
      {children}
    </div>
  );
}

export function Notice({ msg, kind = "success" }: { msg?: string | string[] | null; kind?: "success" | "error" | "warning" | "info" }) {
  const text = Array.isArray(msg) ? msg[0] : msg;
  if (!text) return null;
  return (
    <div className={`wpa-notice ${kind}`} role="status">
      <p>{text}</p>
    </div>
  );
}

export function ScorePill({ score, hasKeyword = true }: { score: number; hasKeyword?: boolean }) {
  if (!hasKeyword) return <span className="wpa-pill none" title="No focus keyword">N/A</span>;
  return <span className={`wpa-pill ${scoreTone(score)}`} title="SEO score">{score}</span>;
}

export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const tone = scoreTone(score);
  const color = tone === "good" ? "#10ac84" : tone === "ok" ? "#f39c12" : "#e74c3c";
  return (
    <span className="wpa-score" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e5e7eb" strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="6" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span style={{ fontSize: size / 3.6, color }}>{score}</span>
    </span>
  );
}

export function fmtDate(d: Date | string | null | undefined, withTime = false) {
  if (!d) return "—";
  const date = new Date(d);
  return date.toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "UTC",
  });
}

export function Pagination({ page, pages, total, href }: { page: number; pages: number; total: number; href: (p: number) => string }) {
  return (
    <div className="pages">
      <span>{total} item{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <>
          {page > 1 ? <Link className="wpa-btn wpa-btn-sm" href={href(1)}>«</Link> : <span className="wpa-btn wpa-btn-sm" aria-disabled="true">«</span>}
          {page > 1 ? <Link className="wpa-btn wpa-btn-sm" href={href(page - 1)}>‹</Link> : <span className="wpa-btn wpa-btn-sm" aria-disabled="true">‹</span>}
          <span>{page} of {pages}</span>
          {page < pages ? <Link className="wpa-btn wpa-btn-sm" href={href(page + 1)}>›</Link> : <span className="wpa-btn wpa-btn-sm" aria-disabled="true">›</span>}
          {page < pages ? <Link className="wpa-btn wpa-btn-sm" href={href(pages)}>»</Link> : <span className="wpa-btn wpa-btn-sm" aria-disabled="true">»</span>}
        </>
      )}
    </div>
  );
}

/** Builds a query string, dropping empty values. */
export function qs(base: string, params: Record<string, string | number | undefined | null>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `${base}?${s}` : base;
}

export const sp = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
