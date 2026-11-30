import type { MenuEntry } from "@/components/admin/shell";
import { can } from "./roles";

export function buildMenu(role: string, pendingComments: number): MenuEntry[] {
  const m: MenuEntry[] = [
    {
      href: "/admin",
      label: "Dashboard",
      icon: "dashboard",
      sub: [
        { href: "/admin", label: "Home" },
        ...(can(role, "edit_others_posts") ? [{ href: "/admin/seo", label: "SEO Overview" }] : []),
      ],
      match: ["/admin/seo"],
    },
  ];
  if (can(role, "edit_posts")) {
    m.push({
      href: "/admin/posts",
      label: "Posts",
      icon: "posts",
      sub: [
        { href: "/admin/posts", label: "All Posts" },
        { href: "/admin/posts/new", label: "Add New Post" },
        ...(can(role, "manage_categories")
          ? [
              { href: "/admin/categories", label: "Categories" },
              { href: "/admin/tags", label: "Tags" },
            ]
          : []),
      ],
    });
  }
  if (can(role, "upload_files")) {
    m.push({
      href: "/admin/media",
      label: "Media",
      icon: "media",
      sub: [
        { href: "/admin/media", label: "Library" },
        { href: "/admin/media/new", label: "Add New Media File" },
      ],
    });
  }
  if (can(role, "edit_pages")) {
    m.push({
      href: "/admin/pages",
      label: "Pages",
      icon: "pages",
      sub: [
        { href: "/admin/pages", label: "All Pages" },
        { href: "/admin/pages/new", label: "Add New Page" },
      ],
    });
  }
  if (can(role, "manage_products")) {
    m.push({
      href: "/admin/products",
      label: "Affiliate Products",
      icon: "products",
      sub: [
        { href: "/admin/products", label: "All Products" },
        { href: "/admin/products/new", label: "Add New Product" },
      ],
    });
  }
  if (can(role, "moderate_comments")) {
    m.push({ href: "/admin/comments", label: "Comments", icon: "comments", bubble: pendingComments });
  }
  if (can(role, "manage_options")) {
    m.push({
      href: "/admin/appearance/menus",
      label: "Appearance",
      icon: "appearance",
      match: ["/admin/appearance"],
      sub: [
        { href: "/admin/appearance/menus", label: "Menus" },
        { href: "/admin/appearance/widgets", label: "Widgets" },
      ],
    });
  }
  m.push({
    href: can(role, "manage_users") ? "/admin/users" : "/admin/profile",
    label: can(role, "manage_users") ? "Users" : "Profile",
    icon: "users",
    match: ["/admin/profile"],
    sub: can(role, "manage_users")
      ? [
          { href: "/admin/users", label: "All Users" },
          { href: "/admin/users/new", label: "Add New User" },
          { href: "/admin/profile", label: "Profile" },
        ]
      : undefined,
  });
  if (can(role, "import_export")) {
    m.push({
      href: "/admin/tools/redirects",
      label: "Tools",
      icon: "tools",
      match: ["/admin/tools"],
      sub: [
        { href: "/admin/tools/redirects", label: "Redirects" },
        { href: "/admin/tools/import", label: "Import" },
        { href: "/admin/tools/export", label: "Export" },
      ],
    });
  }
  if (can(role, "manage_options")) {
    m.push({
      href: "/admin/settings/general",
      label: "Settings",
      icon: "settings",
      match: ["/admin/settings"],
      sub: [
        { href: "/admin/settings/general", label: "General" },
        { href: "/admin/settings/reading", label: "Reading" },
        { href: "/admin/settings/discussion", label: "Discussion" },
        { href: "/admin/settings/seo", label: "SEO & Publishing" },
      ],
    });
  }
  return m;
}

export function newLinks(role: string) {
  const l: { href: string; label: string }[] = [];
  if (can(role, "edit_posts")) l.push({ href: "/admin/posts/new", label: "Post" });
  if (can(role, "upload_files")) l.push({ href: "/admin/media/new", label: "Media" });
  if (can(role, "edit_pages")) l.push({ href: "/admin/pages/new", label: "Page" });
  if (can(role, "manage_products")) l.push({ href: "/admin/products/new", label: "Affiliate product" });
  if (can(role, "manage_users")) l.push({ href: "/admin/users/new", label: "User" });
  return l;
}
