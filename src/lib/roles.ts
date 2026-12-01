import type { Role } from "@/db/schema";

export const ROLE_LABELS: Record<Role, string> = {
  administrator: "Administrator",
  editor: "Editor",
  author: "Author",
  contributor: "Contributor",
  subscriber: "Subscriber",
};

export type Capability =
  | "read"
  | "edit_posts"
  | "publish_posts"
  | "edit_others_posts"
  | "edit_pages"
  | "upload_files"
  | "manage_categories"
  | "moderate_comments"
  | "manage_products"
  | "manage_options"
  | "manage_users"
  | "import_export";

const CAPS: Record<Role, Capability[]> = {
  administrator: [
    "read", "edit_posts", "publish_posts", "edit_others_posts", "edit_pages", "upload_files",
    "manage_categories", "moderate_comments", "manage_products", "manage_options", "manage_users", "import_export",
  ],
  editor: [
    "read", "edit_posts", "publish_posts", "edit_others_posts", "edit_pages", "upload_files",
    "manage_categories", "moderate_comments", "manage_products",
  ],
  author: ["read", "edit_posts", "publish_posts", "upload_files"],
  contributor: ["read", "edit_posts"],
  subscriber: ["read"],
};

export function can(role: Role | string | null | undefined, cap: Capability) {
  return CAPS[(role ?? "subscriber") as Role]?.includes(cap) ?? false;
}
