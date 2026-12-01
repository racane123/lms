import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db";
import { isStudentEmail } from "./student-id";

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
          // Prevent students from registering using reserved placeholder emails.
          if (isStudentEmail(user.email)) {
            throw new APIError("BAD_REQUEST", {
              message: "That email address isn't allowed.",
            });
          }

          // Get the default organization.
          const org = await getDefaultOrganization();

          // Check whether registration is allowed.
          if (!org.allowRegistration) {
            throw new APIError("FORBIDDEN", {
              message: "Registration is currently closed.",
            });
          }

          // Assign the default organization to the new user.
          return {
            data: {
              ...user,
              organizationId: org.id,
            },
          };
        },
      },
    },
  },
});
