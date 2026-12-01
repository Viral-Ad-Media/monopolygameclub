import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { ALLOWED_TYPES, MAX_BLOB_UPLOAD } from "@/lib/media";
import { can } from "@/lib/roles";

// Issues short-lived tokens so the browser can upload large files straight to Vercel Blob.
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        const session = await auth.api.getSession({ headers: await headers() });
        if (!session) throw new Error("Not signed in");
        const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id));
        if (!can(u?.role, "upload_files")) throw new Error("Not allowed");
        return { allowedContentTypes: ALLOWED_TYPES, maximumSizeInBytes: MAX_BLOB_UPLOAD, addRandomSuffix: true };
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 });
  }
}
