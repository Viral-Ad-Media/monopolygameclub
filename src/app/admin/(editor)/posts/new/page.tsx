import { EditorScreen } from "@/components/admin/editor/load";

export const metadata = { title: "Add New Post" };

export default function NewPage() {
  return <EditorScreen type="post" />;
}
