import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { createHash } from "node:crypto";
import { db, databaseUrl } from "@/lib/db";
import { DEMO_MODE, isDemoEmail } from "@/lib/demo";

/** Endpunkte, die Demo-Konten nicht aufrufen dürfen (sonst könnte jemand die Demo für alle sperren). */
const BLOCKED_FOR_DEMO = ["/change-password", "/change-email", "/update-user", "/delete-user", "/revoke-sessions"];

/**
 * Schlüssel für Sitzungen. Im Echtbetrieb gehört er in BETTER_AUTH_SECRET.
 * Nur im Demo-Modus wird er ersatzweise aus der Datenbank-URL abgeleitet: wer diese
 * kennt, hat ohnehin vollen Zugriff, und die Demo braucht so keinen zusätzlichen Schlüssel.
 */
function authSecret(): string | undefined {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  if (DEMO_MODE && databaseUrl)
    return createHash("sha256").update(`stundenwerk-auth:${databaseUrl}`).digest("base64url");
  return undefined;
}

/** Öffentliche Adresse: BETTER_AUTH_URL oder auf Vercel die Produktionsdomain. */
const baseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);

export const auth = betterAuth({
  appName: "Stundenwerk",
  secret: authSecret(),
  baseURL,
  // Vorschau-Deployments auf Vercel haben eine eigene Adresse.
  trustedOrigins: process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : [],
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
