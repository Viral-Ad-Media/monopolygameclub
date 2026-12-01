"use client";

import Link from "next/link";
import { useActionState } from "react";
import { savePost, type FormState } from "@/app/admin/actions";

export function QuickDraft() {
  const [state, action, pending] = useActionState<FormState, FormData>(savePost, undefined);
  return (
    <form action={action} style={{ display: "grid", gap: 10 }}>
      <input type="hidden" name="status" value="draft" />
      <input type="hidden" name="type" value="post" />
      <label style={{ display: "grid", gap: 4 }}>
        Title
        <input type="text" name="title" required minLength={3} />
      </label>
      <label style={{ display: "grid", gap: 4 }}>
        Content
        <textarea name="body" rows={4} placeholder="What's on your mind?" />
      </label>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="wpa-btn wpa-btn-primary" disabled={pending}>{pending ? "Saving…" : "Save Draft"}</button>
        {state?.id && <span>Draft saved. <Link href={`/admin/posts/${state.id}`}>Edit draft</Link></span>}
        {state?.error && !state.id && <span style={{ color: "#c62828" }}>{state.error}</span>}
      </div>
    </form>
  );
}
