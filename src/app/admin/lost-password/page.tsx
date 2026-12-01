import { LoginShell } from "@/components/admin/login-shell";
import { LostPasswordForm } from "./form";

export const metadata = { title: "Lost Password" };

export default function LostPasswordPage() {
  return (
    <LoginShell>
      <LostPasswordForm />
    </LoginShell>
  );
}
