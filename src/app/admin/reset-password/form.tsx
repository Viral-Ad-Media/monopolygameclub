"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "This reset link is invalid or has expired. Ask for a new one." : null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const pw = String(fd.get("password"));
    if (pw !== String(fd.get("password2"))) return setError("The passwords don't match.");
    if (pw.length < 10) return setError("Use at least 10 characters.");
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: pw, token: token ?? "" });
    setPending(false);
    if (error) setError(error.message ?? "This reset link is invalid or has expired.");
    else setDone(true);
  }
  if (done) return <div className="wpa-notice success" style={{ marginTop: 20 }}><p>Your password has been reset. <Link href="/admin/login">Log in</Link></p></div>;
  return (
    <>
      <div className="wpa-notice" style={{ marginTop: 20 }}><p>Enter your new password below.</p></div>
      {error && <div className="wpa-notice error"><p>{error} {error.includes("expired") && <Link href="/admin/lost-password">Get a new link</Link>}</p></div>}
      {token && (
        <form onSubmit={onSubmit} className="wpa-login-card" style={{ marginTop: 0 }}>
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" />
          <label htmlFor="password2">Confirm new password</label>
          <input id="password2" name="password2" type="password" required minLength={10} autoComplete="new-password" />
          <div style={{ textAlign: "right" }}>
            <button className="wpa-btn wpa-btn-primary wpa-btn-lg" disabled={pending}>{pending ? "Saving…" : "Reset Password"}</button>
          </div>
        </form>
      )}
    </>
  );
}
