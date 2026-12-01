"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import * as I from "./icons";

export type MenuEntry = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  bubble?: number;
  /** Extra path prefixes that mark this menu as active. */
  match?: string[];
  sub?: { href: string; label: string }[];
};

const ICONS = {
  dashboard: I.IconDashboard,
  posts: I.IconPosts,
  media: I.IconMedia,
  pages: I.IconPages,
  comments: I.IconComments,
  appearance: I.IconAppearance,
  users: I.IconUsers,
  tools: I.IconTools,
  settings: I.IconSettings,
  products: I.IconProduct,
  seo: I.IconSeo,
};

function isActive(path: string, e: MenuEntry) {
  const prefixes = [e.href, ...(e.match ?? []), ...(e.sub ?? []).map((s) => s.href)];
  return prefixes.some((p) => (p === "/admin" ? path === "/admin" : path === p || path.startsWith(p + "/")));
}

export function AdminShell({
  menu,
  siteTitle,
  userName,
  newLinks,
  signOut,
  children,
}: {
  menu: MenuEntry[];
  siteTitle: string;
  userName: string;
  newLinks: { href: string; label: string }[];
  signOut: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [folded, setFolded] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      // Read the saved preference after hydration so server and client HTML match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFolded(localStorage.getItem("wpa-folded") === "1");
    } catch {}
  }, []);
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  const toggleFold = () => {
    setFolded((f) => {
      try {
        localStorage.setItem("wpa-folded", f ? "0" : "1");
      } catch {}
      return !f;
    });
  };
  // Pick the most specific active submenu link.
  const currentSub = (e: MenuEntry) =>
    (e.sub ?? [])
      .filter((s) => path === s.href || (s.href !== e.href && path.startsWith(s.href + "/")))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? (e.sub?.find((s) => s.href === e.href && path.startsWith(e.href))?.href);

  return (
    <div className={`${folded ? "wpa-folded" : ""} ${open ? "wpa-menu-open" : ""}`} style={{ minHeight: "100%" }}>
      <div className="wpa-bar">
        <button className="wpa-menu-toggle" onClick={() => setOpen((o) => !o)} aria-label="Menu">
          <I.IconMenu size={18} />
        </button>
        <div className="wpa-drop">
          <a href="/" target="_blank">
            <I.IconHome size={16} /> <span className="wpa-hide-mobile">{siteTitle}</span>
          </a>
          <div className="wpa-drop-menu">
            <a href="/" target="_blank">Visit site</a>
          </div>
        </div>
        {newLinks.length > 0 && (
          <div className="wpa-drop">
            <Link href={newLinks[0].href}>
              <I.IconPlus size={16} /> <span>New</span>
            </Link>
            <div className="wpa-drop-menu">
              {newLinks.map((l) => (
                <Link key={l.href} href={l.href}>{l.label}</Link>
              ))}
            </div>
          </div>
        )}
        <div className="wpa-bar-spacer" />
        <div className="wpa-drop right">
          <Link href="/admin/profile">
            <span className="wpa-hide-mobile">Howdy,</span> {userName}
          </Link>
          <div className="wpa-drop-menu">
            <Link href="/admin/profile">Edit profile</Link>
            <form action={signOut}>
              <button type="submit">Log out</button>
            </form>
          </div>
        </div>
      </div>
      <div className="wpa-wrap">
        <nav className="wpa-menu" aria-label="Admin menu">
          <div className="wpa-menu-inner">
            <ul>
              {menu.map((e) => {
                const Icon = ICONS[e.icon];
                const active = isActive(path, e);
                const cur = currentSub(e);
                return (
                  <li key={e.href} className={`wpa-menu-top ${active ? "active" : ""}`}>
                    <Link href={e.href} title={e.label}>
                      <Icon />
                      <span className="wpa-menu-label">
                        {e.label}
                        {!!e.bubble && <span className="wpa-bubble">{e.bubble}</span>}
                      </span>
                    </Link>
                    {e.sub && (
                      <ul className="wpa-menu-sub">
                        {e.sub.map((s) => (
                          <li key={s.href}>
                            <Link href={s.href} className={active && cur === s.href ? "current" : ""}>{s.label}</Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
            <button className="wpa-collapse wpa-hide-mobile" onClick={toggleFold}>
              <I.IconCollapse /> <span className="wpa-menu-label">Collapse menu</span>
            </button>
          </div>
        </nav>
        <main className="wpa-main">{children}</main>
      </div>
    </div>
  );
}
