import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { amountCents, formatEuro, parseEuroToCents } from "@/lib/money";
import { slugify } from "@/lib/slug";

describe("Geldbeträge", () => {
  it("berechnet den Betrag aus Minuten und Stundensatz", () => {
    expect(amountCents(90, 8000)).toBe(12000);
    expect(amountCents(1, 8500)).toBe(142); // 141,67 → 142
  });

  it("liest Euro-Eingaben im deutschen Format", () => {
    expect(parseEuroToCents("85")).toBe(8500);
    expect(parseEuroToCents("85,50")).toBe(8550);
    expect(parseEuroToCents("1.250,00")).toBe(125000);
    expect(parseEuroToCents("")).toBe(0);
    expect(parseEuroToCents("abc")).toBeNull();
    expect(parseEuroToCents("-5")).toBeNull();
  });

  it("formatiert in Euro", () => {
    expect(formatEuro(125050).replace(/\s/g, " ")).toBe("1.250,50 €");
  });
});

describe("CSV", () => {
  it("setzt Anführungszeichen bei Trennzeichen und Zeilenumbrüchen", () => {
    expect(csvCell('Meeting; "Kickoff"')).toBe('"Meeting; ""Kickoff"""');
    expect(csvCell("zwei\nZeilen")).toBe('"zwei\nZeilen"');
  });

  it("entschärft Formeln", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell(-5)).toBe("-5"); // Zahlen bleiben Zahlen
  });

  it("beginnt mit BOM und nutzt Semikolon", () => {
    expect(
      toCsv([
        ["a", 1],
        ["b", 2],
      ]),
    ).toBe("﻿a;1\r\nb;2\r\n");
  });
});

describe("slugify", () => {
  it("ersetzt Umlaute und Sonderzeichen", () => {
    expect(slugify("Müller & Söhne GmbH")).toBe("mueller-soehne-gmbh");
    expect(slugify("  Café Straße  ")).toBe("cafe-strasse");
  });
});
