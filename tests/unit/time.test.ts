import { describe, expect, it } from "vitest";
import { resolveRange } from "@/lib/report-range";
import {
  addDays,
  berlinToUtc,
  daysInRange,
  durationMinutes,
  formatDuration,
  isDateString,
  rangeToInstants,
  startOfWeek,
  toDateString,
  toTimeString,
} from "@/lib/time";

describe("berlinToUtc", () => {
  it("rechnet im Winter mit UTC+1", () => {
    expect(berlinToUtc("2026-12-14", "09:00").toISOString()).toBe("2026-12-14T08:00:00.000Z");
  });

  it("rechnet im Sommer mit UTC+2", () => {
    expect(berlinToUtc("2026-07-01", "09:00").toISOString()).toBe("2026-07-01T07:00:00.000Z");
  });

  it("stimmt direkt nach der Zeitumstellung im März", () => {
    // 29.03.2026: um 02:00 springt die Uhr auf 03:00
    expect(berlinToUtc("2026-03-29", "03:30").toISOString()).toBe("2026-03-29T01:30:00.000Z");
    expect(berlinToUtc("2026-03-29", "01:30").toISOString()).toBe("2026-03-29T00:30:00.000Z");
  });

  it("ist die Umkehrung von toDateString/toTimeString", () => {
    const instant = new Date("2026-10-25T23:15:00Z"); // nach Ende der Sommerzeit
    expect(toDateString(instant)).toBe("2026-10-26");
    expect(toTimeString(instant)).toBe("00:15");
    expect(berlinToUtc("2026-10-26", "00:15").getTime()).toBe(instant.getTime());
  });
});

describe("Kalendertage", () => {
  it("findet den Montag der Woche", () => {
    expect(startOfWeek("2026-12-12")).toBe("2026-12-07"); // Samstag
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07"); // Sonntag
    expect(startOfWeek("2026-12-14")).toBe("2026-12-14"); // Montag
  });

  it("addiert Tage über Monats- und Jahresgrenzen", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("prüft Datumsangaben", () => {
    expect(isDateString("2026-02-28")).toBe(true);
    expect(isDateString("2026-02-30")).toBe(false);
    expect(isDateString("14.12.2026")).toBe(false);
  });

  it("liefert alle Tage eines Zeitraums und die passenden Zeitpunkte", () => {
    const range = { from: "2026-12-07", to: "2026-12-13" };
    expect(daysInRange(range)).toHaveLength(7);
    const { gte, lt } = rangeToInstants(range);
    expect(gte.toISOString()).toBe("2026-12-06T23:00:00.000Z");
    expect(lt.toISOString()).toBe("2026-12-13T23:00:00.000Z");
  });
});

describe("Dauer", () => {
  it("rechnet volle Minuten", () => {
    expect(durationMinutes(new Date("2026-01-01T08:00:00Z"), new Date("2026-01-01T09:30:59Z"))).toBe(90);
  });

  it("wird nie negativ", () => {
    expect(durationMinutes(new Date("2026-01-01T09:00:00Z"), new Date("2026-01-01T08:00:00Z"))).toBe(0);
  });

  it("formatiert als Stunden:Minuten", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(125)).toBe("2:05");
    expect(formatDuration(600)).toBe("10:00");
  });
});

describe("Berichtszeiträume", () => {
  const today = "2026-12-12";
  it("nimmt standardmäßig den aktuellen Monat", () => {
    expect(resolveRange({}, today)).toEqual({ from: "2026-12-01", to: "2026-12-31", preset: "monat" });
  });
  it("berechnet Vormonat und Vorwoche", () => {
    expect(resolveRange({ zeitraum: "vormonat" }, today)).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
    expect(resolveRange({ zeitraum: "vormonat" }, "2027-03-05")).toMatchObject({
      from: "2027-02-01",
      to: "2027-02-28",
    });
    expect(resolveRange({ zeitraum: "vorwoche" }, today)).toMatchObject({ from: "2026-11-30", to: "2026-12-06" });
  });
  it("übernimmt eigene Zeiträume, begrenzt auf ein Jahr", () => {
    expect(resolveRange({ von: "2026-01-01", bis: "2026-01-31" }, today)).toMatchObject({
      from: "2026-01-01",
      to: "2026-01-31",
      preset: null,
    });
    expect(resolveRange({ von: "2020-01-01", bis: "2026-01-01" }, today).to).toBe("2021-01-01");
    expect(resolveRange({ von: "2026-02-01", bis: "2026-01-01" }, today).preset).toBe("monat");
  });
});
