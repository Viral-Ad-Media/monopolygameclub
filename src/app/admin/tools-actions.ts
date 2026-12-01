"use server";

import { updateTag } from "next/cache";
import { redirect as nav } from "next/navigation";
import { CONTENT_TAG } from "@/lib/content";
import { OPTIONS_TAG } from "@/lib/options";
import { REDIRECTS_TAG, invalidateRedirects } from "@/lib/redirects";
import { requireCap } from "@/lib/session";
import { importExport, importWxr, type ImportReport } from "@/lib/transfer";

const MAX = 4 * 1024 * 1024;

export async function runImport(formData: FormData) {
  const u = await requireCap("import_export", "action");
  const file = formData.get("file");
  const fail = (m: string) => nav(`/admin/tools/import?err=${encodeURIComponent(m)}`);
  if (!(file instanceof File) || file.size === 0) fail("Choose a file to import.");
  const f = file as File;
  if (f.size > MAX) fail("That file is larger than 4 MB. Split the export or import in parts.");
  const text = await f.text();
  const opts = { overwrite: formData.get("overwrite") === "on", asDrafts: formData.get("asDrafts") === "on", userId: u.id };
  let report: ImportReport;
  try {
    if (text.trimStart().startsWith("<")) report = await importWxr(text, opts);
    else {
      let data: unknown;
      try { data = JSON.parse(text); } catch { throw new Error("The file isn't valid JSON or WordPress XML."); }
      report = await importExport(data, { ...opts, withSettings: formData.get("withSettings") === "on" });
    }
  } catch (e) {
    fail(e instanceof Error ? e.message : "Import failed.");
    return;
  }
  updateTag(CONTENT_TAG);
  updateTag(OPTIONS_TAG);
  updateTag(REDIRECTS_TAG);
  invalidateRedirects();
  nav(`/admin/tools/import?report=${encodeURIComponent(JSON.stringify(report))}`);
}
