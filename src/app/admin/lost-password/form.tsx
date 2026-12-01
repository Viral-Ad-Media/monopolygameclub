"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LostPasswordForm() {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email"));
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/admin/reset-password" });
    setPending(false);
    if (error) setError(error.message ?? "Something went wrong.");
    else setDone(true);
  }
  return (
    <>
      <div className="wpa-notice" style={{ marginTop: 20 }}>
        <p>{done ? "If that email belongs to an account, a reset link is on its way. Check your inbox (and spam folder)." : "Please enter your email address. You will receive a link to create a new password via email."}</p>
      </div>
      {error && <div className="wpa-notice error"><p>{error}</p></div>}
      {!done && (
        <form onSubmit={onSubmit} className="wpa-login-card" style={{ marginTop: 0 }}>
          <label htmlFor="email">Email Address</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
          <div style={{ textAlign: "right" }}>
            <button className="wpa-btn wpa-btn-primary wpa-btn-lg" disabled={pending}>{pending ? "Sending…" : "Get New Password"}</button>
          </div>
        </form>
      )}
    </>
  );
}
