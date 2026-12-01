import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendEmail } from "./email";

export const auth = betterAuth({
  appName: "Monopoly Game Club",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    // Public sign-up is off: editors are created with `npm run create-admin`.
    disableSignUp: process.env.ALLOW_SIGNUP !== "true",
    minPasswordLength: 10,
    resetPasswordTokenExpiresIn: 60 * 60,
    // "Lost your password?" emails go out through Resend when RESEND_API_KEY is set.
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Reset your password",
        `Someone asked to reset the password for ${user.email}.\n\nTo choose a new password, open this link (valid for 1 hour):\n${url}\n\nIf this wasn't you, ignore this email.`,
      );
    },
  },
  rateLimit: { enabled: true, window: 60, max: 20 },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
