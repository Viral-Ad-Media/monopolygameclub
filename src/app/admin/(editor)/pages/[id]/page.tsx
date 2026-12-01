import { EditorScreen } from "@/components/admin/editor/load";

export const metadata = { title: "Edit Page" };

export default async function EditPage({ params, searchParams }: PageProps<"/admin/pages/[id]">) {
  const { id } = await params;
  const q = await searchParams;
  return <EditorScreen type="page" id={Number(id) || -1} notice={q.restored ? "Revision restored." : undefined} />;
}
