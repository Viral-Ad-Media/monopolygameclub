"use client";

import { useActionState, useState } from "react";
import { submitComment, type CommentState } from "@/lib/comment-actions";

/** Public comment form. Drop it under an article: <CommentForm postId={post.id} />. */
export function CommentForm({ postId, parentId, className = "" }: { postId: number; parentId?: number; className?: string }) {
  const [state, action, busy] = useActionState<CommentState, FormData>(submitComment, {});
  const [t] = useState(() => Date.now());
  if (state.ok) {
    return (
      <p className={`rounded-xl border border-line bg-white p-4 text-sm ${className}`} role="status">
        {state.pending ? "Thanks! Your comment is awaiting moderation." : "Thanks! Your comment is live."}
      </p>
    );
  }
  const field = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm focus:border-ink focus:outline-none";
  return (
    <form action={action} className={`grid gap-3 ${className}`}>
      <input type="hidden" name="postId" value={postId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <input type="hidden" name="t" value={t} />
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>Leave this empty<input type="text" name="website_url" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label className="grid gap-1 text-sm font-semibold">
        Comment
        <textarea name="comment" required rows={5} maxLength={5000} className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Name<input name="name" required maxLength={80} autoComplete="name" className={field} /></label>
        <label className="grid gap-1 text-sm font-semibold">Email<input name="email" type="email" required maxLength={200} autoComplete="email" className={field} /></label>
        <label className="grid gap-1 text-sm font-semibold">Website <span className="font-normal text-muted">(optional)</span><input name="url" type="url" maxLength={300} className={field} /></label>
      </div>
      <p className="text-xs text-muted">Your email is never published.</p>
      {state.error && <p className="text-sm font-semibold text-brand" role="alert">{state.error}</p>}
      <div>
        <button disabled={busy} className="rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand disabled:opacity-60">
          {busy ? "Posting…" : "Post Comment"}
        </button>
      </div>
    </form>
  );
}
