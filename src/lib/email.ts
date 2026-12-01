import "server-only";

export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY);

/** Sends a plain-text email with Resend. Without RESEND_API_KEY it logs and does nothing. */
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[email] RESEND_API_KEY not set; not sending "${subject}" to ${to}.`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "Monopoly Game Club <onboarding@resend.dev>", to: [to], subject, text }),
  });
  if (!res.ok) console.error("[email] Resend error", res.status, await res.text());
  return res.ok;
}
