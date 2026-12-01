import { PostsList } from "@/components/admin/posts-list";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Posts" };

export default async function Page({ searchParams }: PageProps<"/admin/posts">) {
  const user = await requireCap("edit_posts");
  return <PostsList type="post" user={user} searchParams={await searchParams} />;
}
