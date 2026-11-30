import { Suspense } from "react";

export default function EditorLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<p style={{ padding: 20 }}>Loading editor…</p>}>{children}</Suspense>;
}
