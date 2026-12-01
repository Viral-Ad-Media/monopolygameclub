import type { Metadata } from "next";
import { LoginShell } from "@/components/admin/login-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log In", robots: { index: false } };

export default function LoginPage() {
  return (
    <LoginShell>
      <LoginForm />
    </LoginShell>
  );
}
