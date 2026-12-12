import { z } from "zod";
import { parseEuroToCents } from "./money";
import { isDateString } from "./time";

const trimmed = (max: number) => z.string().trim().max(max, `Höchstens ${max} Zeichen.`);
const required = (max: number, message = "Bitte ausfüllen.") => trimmed(max).min(1, message);

export const workspaceSchema = z.object({
  name: required(60, "Bitte gib einen Namen ein.").min(2, "Mindestens 2 Zeichen."),
});

export const clientSchema = z.object({ name: required(80, "Bitte gib einen Namen ein.") });

const optionalId = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable();

export const projectSchema = z.object({
  name: required(80, "Bitte gib einen Namen ein."),
  clientId: optionalId,
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Ungültige Farbe."),
  billable: z.boolean(),
  hourlyRate: z.string().transform((value, ctx) => {
    const cents = parseEuroToCents(value);
    if (cents === null || cents > 100_000) {
      ctx.addIssue({ code: "custom", message: "Bitte einen Betrag zwischen 0 und 1.000 € eingeben." });
      return z.NEVER;
    }
    return cents;
  }),
  budgetHours: z.string().transform((value, ctx) => {
    const text = value.trim().replace(",", ".");
    if (text === "") return null;
    const hours = Number(text);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 10_000) {
      ctx.addIssue({ code: "custom", message: "Bitte eine Stundenzahl größer als 0 eingeben." });
      return z.NEVER;
    }
    return Math.round(hours * 60);
  }),
});
export type ProjectInput = z.infer<typeof projectSchema>;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Uhrzeit im Format HH:MM.");

export const entrySchema = z
  .object({
    projectId: required(40, "Bitte wähle ein Projekt."),
    description: trimmed(200),
    date: z.string().refine(isDateString, "Ungültiges Datum."),
    start: time,
    end: time,
    billable: z.boolean(),
  })
  .refine((v) => v.end > v.start, { message: "Das Ende muss nach dem Beginn liegen.", path: ["end"] });
export type EntryInput = z.infer<typeof entrySchema>;

export const timerSchema = z.object({
  projectId: required(40, "Bitte wähle ein Projekt."),
  description: trimmed(200),
});

export const invitationSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Bitte eine gültige E-Mail-Adresse eingeben.")),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export const roleSchema = z.enum(["ADMIN", "MEMBER"]);

/** Erste Fehlermeldung pro Feld, für die Anzeige unter den Eingabefeldern. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] ??= issue.message;
  }
  return result;
}
