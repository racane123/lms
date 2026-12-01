import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db";

import { APIError } from "better-auth/api";
import { sendEmail } from "./email";
import { getDefaultOrganization } from "./tenant"; // replaces the getDefaultOrganizationId import
//import { getDefaultOrganizationId } from "./tenant";

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Extension point: swap for a real email service in Phase 4+.
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your password",
        text: `Use this link to reset your password:\n${url}\n\nIf you didn't request this, you can ignore this email.`,
      });
    },
  },

  // Extension point for OAuth: add `socialProviders: { google: {...} }` here.

  user: {
    additionalFields: {
      // input:false => clients can NOT set these at sign-up (prevents self-promotion to ADMIN)
      role: { type: "string", defaultValue: "STUDENT", input: false },
      isActive: { type: "boolean", defaultValue: true, input: false },
      organizationId: { type: "string", required: false, input: false },
    },
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const org = await getDefaultOrganization();
          if (!org.allowRegistration) {
            throw new APIError("FORBIDDEN", { message: "Registration is currently closed." });
          }
          return { data: { ...user, organizationId: org.id } };
        },
      },
    },
  },

  rateLimit: {
    enabled: process.env.DISABLE_AUTH_RATE_LIMIT !== "true",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 3 },
      "/forget-password": { window: 60, max: 3 },
    },
  },
});
