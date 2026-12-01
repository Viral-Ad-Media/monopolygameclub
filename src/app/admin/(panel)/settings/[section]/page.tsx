import { notFound } from "next/navigation";
import { saveSettings } from "@/app/admin/settings-actions";
import { Notice, PageHeading } from "@/components/admin/ui";
import { emailEnabled } from "@/lib/email";
import { blobEnabled } from "@/lib/media";
import { getSettingsFresh } from "@/lib/options";
import { requireCap } from "@/lib/session";

const TITLES: Record<string, string> = { general: "General Settings", reading: "Reading Settings", discussion: "Discussion Settings", seo: "SEO & Publishing Settings" };

export const metadata = { title: "Settings" };

export default async function SettingsPage({ params, searchParams }: PageProps<"/admin/settings/[section]">) {
  await requireCap("manage_options");
  const { section } = await params;
  if (!TITLES[section]) notFound();
  const q = await searchParams;
  const s = await getSettingsFresh();
  return (
    <>
      <PageHeading title={TITLES[section]} />
      <Notice msg={q.msg} />
      <form action={saveSettings}>
        <input type="hidden" name="section" value={section} />
        <table className="wpa-form-table">
          <tbody>
            {section === "general" && (
              <>
                <tr><th><label htmlFor="siteTitle">Site Title</label></th><td><input id="siteTitle" type="text" name="siteTitle" defaultValue={s.general.siteTitle} className="regular" /></td></tr>
                <tr><th><label htmlFor="tagline">Tagline</label></th><td><input id="tagline" type="text" name="tagline" defaultValue={s.general.tagline} className="large" /><p className="wpa-desc">In a few words, explain what this site is about.</p></td></tr>
                <tr><th><label htmlFor="description">Site description</label></th><td><textarea id="description" name="description" rows={3} defaultValue={s.general.description} className="large" /><p className="wpa-desc">Used as the home page meta description and in the footer.</p></td></tr>
                <tr><th>Integrations</th><td>
                  <p style={{ margin: 0 }}>Email (Resend): <strong>{emailEnabled() ? "connected" : "not set up"}</strong>{!emailEnabled() && " — add RESEND_API_KEY (and EMAIL_FROM) in Vercel to send password reset emails."}</p>
                  <p style={{ margin: "6px 0 0" }}>Large uploads (Vercel Blob): <strong>{blobEnabled() ? "connected" : "not set up"}</strong>{!blobEnabled() && " — connect a Blob store in Vercel (BLOB_READ_WRITE_TOKEN) for files over 4 MB."}</p>
                </td></tr>
              </>
            )}
            {section === "reading" && (
              <>
                <tr><th><label htmlFor="ppp">Blog pages show at most</label></th><td><input id="ppp" type="number" name="postsPerPage" min={1} max={100} defaultValue={s.reading.postsPerPage} style={{ width: 80 }} /> posts</td></tr>
                <tr><th>Search engine visibility</th><td><label><input type="checkbox" name="discourage" defaultChecked={!s.reading.searchEngineVisible} /> Discourage search engines from indexing this site</label><p className="wpa-desc">It is up to search engines to honour this request.</p></td></tr>
              </>
            )}
            {section === "discussion" && (
              <>
                <tr><th>Default post settings</th><td><label><input type="checkbox" name="commentsEnabled" defaultChecked={s.discussion.commentsEnabled} /> Allow people to submit comments on new posts</label></td></tr>
                <tr><th>Before a comment appears</th><td><label><input type="checkbox" name="moderation" defaultChecked={s.discussion.moderation} /> Comment must be manually approved</label></td></tr>
                <tr><th><label htmlFor="close">Close comments</label></th><td>Automatically close comments on posts older than <input id="close" type="number" name="closeAfterDays" min={0} defaultValue={s.discussion.closeAfterDays} style={{ width: 70 }} /> days (0 = never)</td></tr>
              </>
            )}
            {section === "seo" && (
              <>
                <tr><th><label htmlFor="minScore">Minimum SEO score to publish</label></th><td><input id="minScore" type="number" name="minScore" min={0} max={100} defaultValue={s.seo.minScore} style={{ width: 80 }} /> / 100<p className="wpa-desc">Blog posts below this score can be saved as drafts but not published. 80+ matches a green Rank Math score.</p></td></tr>
                <tr><th>Publishing gate</th><td><label><input type="checkbox" name="enforce" defaultChecked={s.seo.enforce} /> Block publishing of posts below the minimum score</label></td></tr>
                <tr><th><label htmlFor="siteHost">Site domain</label></th><td><input id="siteHost" type="text" name="siteHost" defaultValue={s.seo.siteHost} className="regular" /><p className="wpa-desc">Links to this domain count as internal links in the SEO analysis.</p></td></tr>
              </>
            )}
          </tbody>
        </table>
        <button className="wpa-btn wpa-btn-primary wpa-btn-lg">Save Changes</button>
      </form>
    </>
  );
}
