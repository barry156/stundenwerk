import { addDays, isDateString, startOfWeek, type Range } from "./time";

export const PRESETS = {
  woche: "Diese Woche",
  vorwoche: "Letzte Woche",
  monat: "Dieser Monat",
  vormonat: "Letzter Monat",
} as const;
export type Preset = keyof typeof PRESETS;

/** Zeitraum aus den Suchparametern (?zeitraum=… oder ?von=…&bis=…), höchstens ein Jahr. */
export function resolveRange(
  query: { zeitraum?: string; von?: string; bis?: string },
  today: string,
): Range & { preset: Preset | null } {
  if (query.von && query.bis && isDateString(query.von) && isDateString(query.bis) && query.von <= query.bis) {
    const maxTo = addDays(query.von, 366);
    return { from: query.von, to: query.bis < maxTo ? query.bis : maxTo, preset: null };
  }
  const preset: Preset = query.zeitraum && query.zeitraum in PRESETS ? (query.zeitraum as Preset) : "monat";
  const monthStart = `${today.slice(0, 8)}01`;
  switch (preset) {
    case "woche":
      return { from: startOfWeek(today), to: addDays(startOfWeek(today), 6), preset };
    case "vorwoche":
      return { from: addDays(startOfWeek(today), -7), to: addDays(startOfWeek(today), -1), preset };
    case "vormonat": {
      const lastOfPrevious = addDays(monthStart, -1);
      return { from: `${lastOfPrevious.slice(0, 8)}01`, to: lastOfPrevious, preset };
    }
    default: {
      const nextMonth = addDays(monthStart, 32);
      return { from: monthStart, to: addDays(`${nextMonth.slice(0, 8)}01`, -1), preset };
    }
  }
}
