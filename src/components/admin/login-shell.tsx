import Link from "next/link";

export function LoginShell({ children, links = true }: { children: React.ReactNode; links?: boolean }) {
  return (
    <div className="wpa-login">
      <div className="wpa-login-box">
        <div style={{ textAlign: "center" }}>
          <Link href="/" style={{ display: "inline-grid", placeItems: "center", width: 72, height: 72, borderRadius: 16, background: "#d4001a", color: "#fff", fontWeight: 900, fontSize: 28, textDecoration: "none", boxShadow: "0 4px 0 #a30014" }}>MG</Link>
        </div>
        {children}
        {links && (
          <div className="wpa-login-links">
            <p><Link href="/admin/lost-password">Lost your password?</Link></p>
            <p><Link href="/">← Go to Monopoly Game Club</Link></p>
          </div>
        )}
      </div>
    </div>
  );
}

