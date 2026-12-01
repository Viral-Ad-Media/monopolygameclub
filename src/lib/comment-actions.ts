"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { comment, post } from "@/db/schema";
import { auth } from "./auth";
import { CONTENT_TAG } from "./content";
import { getSettingsFresh } from "./options";

export type CommentState = { ok?: boolean; error?: string; pending?: boolean };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Public comment form handler: honeypot, rate limit, discussion settings and moderation. */
export async function submitComment(_prev: CommentState, formData: FormData): Promise<CommentState> {
  // Bots fill the hidden field; pretend it worked.
  if (String(formData.get("website_url") ?? "")) return { ok: true, pending: true };
  const startedAt = Number(formData.get("t")) || 0;
  if (startedAt && Date.now() - startedAt < 3000) return { error: "That was quick. Please try again." };

  const postId = Number(formData.get("postId"));
  const parentId = Number(formData.get("parentId")) || null;
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const email = String(formData.get("email") ?? "").trim().slice(0, 200);
  const urlRaw = String(formData.get("url") ?? "").trim().slice(0, 300);
  const content = String(formData.get("comment") ?? "").trim().slice(0, 5000);
  if (!name || !EMAIL.test(email)) return { error: "Please enter your name and a valid email address." };
  if (content.length < 2) return { error: "Please write a comment." };
  const authorUrl = /^https?:\/\/[^\s]+$/i.test(urlRaw) ? urlRaw : null;

  const settings = await getSettingsFresh();
  if (!settings.discussion.commentsEnabled) return { error: "Comments are closed." };
  const [p] = await db.select({ id: post.id, status: post.status, allowComments: post.allowComments, publishedAt: post.publishedAt }).from(post).where(eq(post.id, postId));
  if (!p || p.status !== "published" || !p.allowComments) return { error: "Comments are closed on this article." };
  const days = settings.discussion.closeAfterDays;
  if (days > 0 && p.publishedAt && Date.now() - p.publishedAt.getTime() > days * 86_400_000) return { error: "Comments are closed on this article." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  if (ip) {
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(comment)
      .where(and(eq(comment.ip, ip), gt(comment.createdAt, new Date(Date.now() - 10 * 60_000))));
    if (n >= 5) return { error: "You're commenting too fast. Please wait a few minutes." };
  }

  const session = await auth.api.getSession({ headers: h }).catch(() => null);
  const links = (content.match(/https?:\/\//g) ?? []).length;
  let status: "pending" | "approved" | "spam" = settings.discussion.moderation ? "pending" : "approved";
  if (session) status = "approved";
  if (links > 2) status = "spam";
  if (!session && links > 0 && status === "approved") status = "pending";

  await db.insert(comment).values({
    postId, parentId, authorName: name, authorEmail: email, authorUrl, content, status,
    userId: session?.user.id ?? null, ip, userAgent: (h.get("user-agent") ?? "").slice(0, 300),
  });
  if (status === "approved") updateTag(CONTENT_TAG);
  return { ok: true, pending: status !== "approved" };
}
