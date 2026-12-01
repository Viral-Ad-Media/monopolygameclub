import { MediaLibrary } from "@/components/admin/media-library";
import { PageHeading } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Upload New Media" };

export default async function NewMediaPage() {
  await requireCap("upload_files");
  return (
    <>
      <PageHeading title="Upload New Media" />
      <p>Drop files on the toolbar below or click <strong>Upload files</strong>. Images are stored with the site; with Vercel Blob storage connected, files up to 100 MB are supported.</p>
      <MediaLibrary autoOpenUpload />
    </>
  );
}
