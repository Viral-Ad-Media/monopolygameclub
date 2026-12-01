import { EditorScreen } from "@/components/admin/editor/load";

export const metadata = { title: "Add New Page" };

export default function NewPage() {
  return <EditorScreen type="page" />;
}
