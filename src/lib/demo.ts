/** Demo-Modus: Demo-Konten auf der Anmeldeseite, Schutz dieser Konten, Zurücksetzen nach 24 Stunden. */
export const DEMO_MODE = process.env.DEMO_MODE === "true";

export const DEMO_DOMAIN = "@stundenwerk.demo";
export const DEMO_PASSWORD = "stundenwerk-demo";
export const DEMO_WORKSPACE_SLUG = "pixelwerk-studio";

export const DEMO_ACCOUNTS = [
  { email: `lena${DEMO_DOMAIN}`, name: "Lena Hoffmann", role: "Inhaberin" },
  { email: `tim${DEMO_DOMAIN}`, name: "Tim Wagner", role: "Admin" },
  { email: `sara${DEMO_DOMAIN}`, name: "Sara Yilmaz", role: "Mitglied" },
] as const;

/** Beispiel-Workspace der Demo: Team, Tarif und Bestand sind dort gesperrt. */
export function isDemoWorkspace(slug: string): boolean {
  return DEMO_MODE && slug === DEMO_WORKSPACE_SLUG;
}

export function isDemoEmail(email: string): boolean {
  return DEMO_MODE && email.toLowerCase().endsWith(DEMO_DOMAIN);
}
