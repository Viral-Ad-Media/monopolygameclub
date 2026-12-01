import { NextResponse, type NextRequest } from "next/server";
import { requireCap } from "@/lib/session";
import { buildExport, EXPORT_SECTIONS, type ExportSection } from "@/lib/transfer";

export async function GET(req: NextRequest) {
  await requireCap("import_export");
  const what = req.nextUrl.searchParams.getAll("what").filter((w): w is ExportSection => (EXPORT_SECTIONS as readonly string[]).includes(w));
  const data = await buildExport(what.length ? what : [...EXPORT_SECTIONS]);
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="monopolygameclub-export-${date}.json"`,
      "cache-control": "no-store",
    },
  });
}
