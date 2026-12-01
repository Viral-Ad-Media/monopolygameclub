import "server-only";
import { randomBytes } from "node:crypto";
import { auth } from "./auth";

/** Creates a reset token the same way "Lost your password?" does, valid for 24 hours. */
export async function createResetToken(userId: string) {
  const ctx = await auth.$context;
  const token = randomBytes(18).toString("base64url");
  await ctx.internalAdapter.createVerificationValue({
    value: userId,
    identifier: `reset-password:${token}`,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });
  return token;
}
