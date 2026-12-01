import { MediaLibrary } from "@/components/admin/media-library";
import { PageHeading } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Media Library" };

export default async function MediaPage() {
  await requireCap("upload_files");
  return (
    <>
      <PageHeading title="Media Library" action={{ href: "/admin/media/new", label: "Add New Media File" }} />
      <MediaLibrary />
    </>
  );
}
