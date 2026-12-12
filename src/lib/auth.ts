import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { isDemoEmail } from "@/lib/demo";

/** Endpunkte, die Demo-Konten nicht aufrufen dürfen (sonst könnte jemand die Demo für alle sperren). */
const BLOCKED_FOR_DEMO = ["/change-password", "/change-email", "/update-user", "/delete-user", "/revoke-sessions"];

export const auth = betterAuth({
  appName: "Stundenwerk",
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 Tage
    updateAge: 60 * 60 * 24, // täglich verlängern
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    // In der Datenbank statt im Speicher: auf Serverless-Plattformen teilen sich alle Instanzen die Zähler.
    storage: "database",
    modelName: "rateLimit",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60 * 10, max: 5 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!BLOCKED_FOR_DEMO.includes(ctx.path)) return;
      const session = await getSessionFromCtx(ctx);
      if (session && isDemoEmail(session.user.email)) {
        throw new APIError("FORBIDDEN", { message: "Demo-Konten können nicht geändert werden." });
      }
    }),
  },
  plugins: [nextCookies()],
});
