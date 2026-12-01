import Link from "next/link";
import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { category, comment, post, postTag, tag, user as userTable } from "@/db/schema";
import { bulkPosts } from "@/app/admin/actions";
import { CheckAll, ConfirmButton } from "./check-all";
import { Notice, PageHeading, Pagination, ScorePill, fmtDate, qs, sp } from "./ui";
import { getSettingsFresh } from "@/lib/options";
import { can } from "@/lib/roles";
import type { CurrentUser } from "@/lib/session";

const PER_PAGE = 20;
const STATUS_LABEL: Record<string, string> = { draft: "Draft", pending: "Pending", published: "Published", trash: "Trash" };

export async function PostsList({
  type,
  user,
  searchParams,
}: {
  type: "post" | "page";
  user: CurrentUser;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const base = type === "post" ? "/admin/posts" : "/admin/pages";
  const status = sp(searchParams.status);
  const s = sp(searchParams.s);
  const cat = Number(sp(searchParams.cat)) || undefined;
  const tagSlug = sp(searchParams.tag);
  const seo = sp(searchParams.seo);
  const mine = sp(searchParams.author) === "me";
  const page = Math.max(1, Number(sp(searchParams.paged)) || 1);
  const orderby = sp(searchParams.orderby) || "date";
  const order = sp(searchParams.order) === "asc" ? "asc" : "desc";
  const settings = await getSettingsFresh();
  const min = settings.seo.minScore;

  const own = !can(user.role, "edit_others_posts") && type === "post";
  const scope: SQL[] = [eq(post.type, type)];
  if (own) scope.push(eq(post.authorId, user.id));

  const statusCounts = await db.select({ status: post.status, n: count() }).from(post).where(and(...scope)).groupBy(post.status);
  const cnt = (st: string) => statusCounts.find((c) => c.status === st)?.n ?? 0;
  const allCount = statusCounts.filter((c) => c.status !== "trash").reduce((a, c) => a + c.n, 0);

  const where: SQL[] = [...scope];
  where.push(status ? eq(post.status, status as "draft") : ne(post.status, "trash"));
  if (s) where.push(or(ilike(post.title, `%${s}%`), ilike(post.body, `%${s}%`))!);
  if (cat) where.push(eq(post.categoryId, cat));
  if (mine) where.push(eq(post.authorId, user.id));
  if (seo === "below") where.push(sql`${post.seoScore} < ${min}`);
  if (seo === "good") where.push(sql`${post.seoScore} >= ${min}`);
  if (tagSlug) {
    const [t] = await db.select().from(tag).where(eq(tag.slug, tagSlug));
    where.push(t ? inArray(post.id, db.select({ id: postTag.postId }).from(postTag).where(eq(postTag.tagId, t.id))) : sql`false`);
  }

  const [{ n: total }] = await db.select({ n: count() }).from(post).where(and(...where));
  const sortCol = orderby === "title" ? post.title : orderby === "seo" ? post.seoScore : sql`coalesce(${post.publishedAt}, ${post.updatedAt})`;
  const rows = await db
    .select({
      id: post.id,
      title: post.title,
      slug: post.slug,
      status: post.status,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      seoScore: post.seoScore,
      focusKeyword: post.focusKeyword,
      authorId: post.authorId,
      authorName: userTable.name,
      categoryId: category.id,
      categoryName: category.name,
    })
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .leftJoin(userTable, eq(post.authorId, userTable.id))
    .where(and(...where))
    .orderBy(order === "asc" ? asc(sortCol) : desc(sortCol), desc(post.id))
    .limit(PER_PAGE)
    .offset((page - 1) * PER_PAGE);

  const ids = rows.map((r) => r.id);
  const tagRows = ids.length
    ? await db.select({ postId: postTag.postId, name: tag.name, slug: tag.slug }).from(postTag).innerJoin(tag, eq(postTag.tagId, tag.id)).where(inArray(postTag.postId, ids))
    : [];
  const commentRows = ids.length
    ? await db.select({ postId: comment.postId, n: count() }).from(comment).where(and(inArray(comment.postId, ids), eq(comment.status, "approved"))).groupBy(comment.postId)
    : [];
  const categories = type === "post" ? await db.select({ id: category.id, name: category.name }).from(category).orderBy(asc(category.sortOrder)) : [];

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const params = { status, s, cat, tag: tagSlug, seo, orderby: orderby === "date" ? "" : orderby, order: order === "desc" ? "" : order };
  const back = qs(base, { ...params, paged: page > 1 ? page : "" });
  const sortLink = (col: string) => qs(base, { ...params, orderby: col, order: orderby === col && order === "asc" ? "desc" : "asc" });
  const label = type === "post" ? "Posts" : "Pages";
  const isTrash = status === "trash";
  const canBulkTax = type === "post" && can(user.role, "manage_categories");

  const bulkOptions = isTrash ? (
    <>
      <option value="restore">Restore</option>
      <option value="delete">Delete permanently</option>
    </>
  ) : (
    <>
      <option value="trash">Move to Trash</option>
      <option value="draft">Set to Draft</option>
      {can(user.role, type === "page" ? "edit_pages" : "publish_posts") && <option value="publish">Publish (SEO {type === "post" ? `${min}+` : "n/a"})</option>}
      {canBulkTax && <option value="category">Change category…</option>}
      {canBulkTax && <option value="add_tags">Add tags…</option>}
      {canBulkTax && <option value="remove_tags">Remove tags…</option>}
    </>
  );

  return (
    <>
      <PageHeading title={label} action={{ href: `${base}/new`, label: type === "post" ? "Add New Post" : "Add New Page" }} />
      <Notice msg={searchParams.msg} />
      <ul className="wpa-subsubsub">
        <li><Link className={!status ? "current" : ""} href={base}>All <span className="count">({allCount})</span></Link></li>
        {!own && <li><Link className={mine ? "current" : ""} href={qs(base, { author: "me" })}>Mine</Link></li>}
        {(["published", "draft", "pending", "trash"] as const).filter((st) => cnt(st)).map((st) => (
          <li key={st}><Link className={status === st ? "current" : ""} href={qs(base, { status: st })}>{STATUS_LABEL[st]} <span className="count">({cnt(st)})</span></Link></li>
        ))}
      </ul>

      <form method="get" action={base} className="wpa-tablenav" style={{ justifyContent: "flex-end", marginTop: -30 }}>
        {status && <input type="hidden" name="status" value={status} />}
        <input type="search" name="s" defaultValue={s} aria-label={`Search ${label}`} />
        <button className="wpa-btn">Search {label}</button>
      </form>

      <form id="wpa-filters" method="get" action={base} hidden>
        {status && <input type="hidden" name="status" value={status} />}
        {s && <input type="hidden" name="s" value={s} />}
      </form>
      <form action={bulkPosts}>
        <input type="hidden" name="back" value={back} />
        <div className="wpa-tablenav">
          <select name="action" aria-label="Bulk actions" defaultValue="">
            <option value="">Bulk actions</option>
            {bulkOptions}
          </select>
          {canBulkTax && !isTrash && (
            <>
              <select name="bulkCategory" aria-label="Category for bulk edit" defaultValue="">
                <option value="">— Category —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input type="text" name="bulkTags" placeholder="tags, comma separated" aria-label="Tags for bulk edit" style={{ width: 170 }} />
            </>
          )}
          <button className="wpa-btn">Apply</button>
          {type === "post" && (
            <span className="wpa-hide-mobile" style={{ display: "flex", gap: 6 }}>
              <FilterSelect name="cat" value={cat ? String(cat) : ""} options={[["", "All Categories"], ...categories.map((c) => [String(c.id), c.name] as [string, string])]} />
              <FilterSelect name="seo" value={seo} options={[["", "All SEO Scores"], ["below", `Below ${min}`], ["good", `${min} and above`]]} />
              <button className="wpa-btn" form="wpa-filters">Filter</button>
            </span>
          )}
          <span className="spacer" />
          <Pagination page={page} pages={pages} total={total} href={(p) => qs(base, { ...params, paged: p })} />
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="wpa-table">
            <thead>
              <tr>
                <td className="check"><CheckAll /></td>
                <th><Link href={sortLink("title")}>Title</Link></th>
                <th className="wpa-col-hide">Author</th>
                {type === "post" && <th className="wpa-col-hide">Categories</th>}
                {type === "post" && <th className="wpa-col-hide">Tags</th>}
                <th className="wpa-col-hide" title="Comments">💬</th>
                <th><Link href={sortLink("seo")}>SEO</Link></th>
                <th className="wpa-col-hide"><Link href={sortLink("date")}>Date</Link></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={8} className="wpa-empty">No {label.toLowerCase()} found{isTrash ? " in Trash" : ""}.</td></tr>
              )}
              {rows.map((r) => {
                const edit = `${base}/${r.id}`;
                const tags = tagRows.filter((t) => t.postId === r.id);
                const scheduled = r.status === "published" && r.publishedAt && r.publishedAt > new Date();
                return (
                  <tr key={r.id}>
                    <th className="check" scope="row"><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.title}`} /></th>
                    <td className="title">
                      {isTrash ? <strong>{r.title}</strong> : <Link className="row-title" href={edit}>{r.title}</Link>}
                      {r.status !== "published" && !isTrash && <span className="state"> — {STATUS_LABEL[r.status]}</span>}
                      {scheduled && <span className="state"> — Scheduled</span>}
                      <div className="wpa-row-actions">
                        {isTrash ? (
                          <>
                            <button type="submit" formAction={restoreOne.bind(null, r.id)}>Restore</button>
                            <span className="danger"><ConfirmButton message="Delete permanently? This can't be undone." formAction={deleteOne.bind(null, r.id)}>Delete Permanently</ConfirmButton></span>
                          </>
                        ) : (
                          <>
                            <Link href={edit}>Edit</Link>
                            <Link href={`${edit}/revisions`}>Revisions</Link>
                            <span className="danger"><button type="submit" formAction={trashOne.bind(null, r.id)}>Trash</button></span>
                            {r.status === "published" ? <a href={`/${r.slug}`} target="_blank">View</a> : <Link href={`/admin/preview/${r.id}`} target="_blank">Preview</Link>}
                          </>
                        )}
                      </div>
                    </td>
                    <td className="wpa-col-hide">{r.authorName ?? "—"}</td>
                    {type === "post" && <td className="wpa-col-hide">{r.categoryId ? <Link href={qs(base, { cat: r.categoryId })}>{r.categoryName}</Link> : "—"}</td>}
                    {type === "post" && (
                      <td className="wpa-col-hide">
                        {tags.length ? tags.map((t, i) => <span key={t.slug}>{i > 0 && ", "}<Link href={qs(base, { tag: t.slug })}>{t.name}</Link></span>) : "—"}
                      </td>
                    )}
                    <td className="wpa-col-hide">{commentRows.find((c) => c.postId === r.id)?.n ?? 0}</td>
                    <td>
                      <ScorePill score={r.seoScore} hasKeyword={!!r.focusKeyword} />
                      {type === "post" && r.seoScore < min && r.status !== "trash" && <div style={{ fontSize: 11, color: "#c62828", marginTop: 3 }}>Below {min}</div>}
                    </td>
                    <td className="wpa-col-hide">
                      {scheduled ? "Scheduled" : r.status === "published" ? "Published" : "Last Modified"}
                      <br />
                      {fmtDate(r.status === "published" ? r.publishedAt : r.updatedAt, true)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="wpa-tablenav">
          <span className="spacer" />
          <Pagination page={page} pages={pages} total={total} href={(p) => qs(base, { ...params, paged: p })} />
        </div>
      </form>
    </>
  );
}

function FilterSelect({ name, value, options }: { name: string; value: string; options: [string, string][] }) {
  return (
    <select aria-label={name} defaultValue={value} name={name} form="wpa-filters">
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

async function trashOne(id: number, fd: FormData) {
  "use server";
  fd.delete("ids");
  fd.set("id", String(id));
  fd.set("action", "trash");
  await bulkPosts(fd);
}
async function restoreOne(id: number, fd: FormData) {
  "use server";
  fd.delete("ids");
  fd.set("id", String(id));
  fd.set("action", "restore");
  await bulkPosts(fd);
}
async function deleteOne(id: number, fd: FormData) {
  "use server";
  fd.delete("ids");
  fd.set("id", String(id));
  fd.set("action", "delete");
  await bulkPosts(fd);
}
