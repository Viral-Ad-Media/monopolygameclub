import { RevisionsScreen } from "@/components/admin/revisions";

export const metadata = { title: "Revisions" };

export default async function Page({ params, searchParams }: PageProps<"/admin/pages/[id]/revisions">) {
  const { id } = await params;
  return <RevisionsScreen postId={Number(id) || 0} searchParams={await searchParams} />;
}
