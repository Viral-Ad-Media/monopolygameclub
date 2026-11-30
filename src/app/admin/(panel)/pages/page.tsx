import { PostsList } from "@/components/admin/posts-list";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Pages" };

export default async function Page({ searchParams }: PageProps<"/admin/pages">) {
  const user = await requireCap("edit_pages");
  return <PostsList type="page" user={user} searchParams={await searchParams} />;
}
