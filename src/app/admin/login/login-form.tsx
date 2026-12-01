"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const { error } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
      rememberMe: form.get("remember") === "on",
    });
    setPending(false);
    if (error) {
      setError(error.message ?? "Sign in failed");
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <>
      {error && <div className="wpa-notice error" role="alert" style={{ marginTop: 20 }}><p><strong>Error:</strong> {error}</p></div>}
      <form onSubmit={onSubmit} className="wpa-login-card">
        <label htmlFor="email">Email Address</label>
        <input id="email" name="email" type="email" required autoComplete="email" />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center", margin: 0 }}>
            <input type="checkbox" name="remember" defaultChecked /> Remember Me
          </label>
          <button disabled={pending} className="wpa-btn wpa-btn-primary wpa-btn-lg">{pending ? "Logging in…" : "Log In"}</button>
        </div>
      </form>
    </>
  );
}
