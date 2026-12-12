const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

export function formatEuro(cents: number): string {
  return eur.format(cents / 100);
}

/** Betrag in Cent für eine Dauer in Minuten bei einem Stundensatz in Cent (kaufmännisch gerundet). */
export function amountCents(minutes: number, hourlyRateCents: number): number {
  return Math.round((minutes * hourlyRateCents) / 60);
}

/** "85" oder "85,50" (Euro) → 8550 Cent. Gibt null bei ungültiger Eingabe zurück. */
export function parseEuroToCents(input: string): number | null {
  const normalized = input.trim().replace(/\./g, "").replace(",", ".");
  if (normalized === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}
