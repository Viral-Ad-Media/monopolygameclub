import { EditorScreen } from "@/components/admin/editor/load";

export const metadata = { title: "Edit Post" };

export default async function EditPage({ params, searchParams }: PageProps<"/admin/posts/[id]">) {
  const { id } = await params;
  const q = await searchParams;
  return <EditorScreen type="post" id={Number(id) || -1} notice={q.restored ? "Revision restored." : undefined} />;
}
