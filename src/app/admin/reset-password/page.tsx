import { Suspense } from "react";
import { LoginShell } from "@/components/admin/login-shell";
import { ResetForm } from "./form";

export const metadata = { title: "Reset Password" };

export default function ResetPasswordPage() {
  return (
    <LoginShell>
      <Suspense>
        <ResetForm />
      </Suspense>
    </LoginShell>
  );
}
