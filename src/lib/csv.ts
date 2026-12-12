/**
 * CSV für deutsches Excel: Semikolon als Trenner, UTF-8 mit BOM.
 * Zellen, die mit =, +, -, @ beginnen, bekommen ein ' vorangestellt,
 * damit Excel sie nicht als Formel ausführt (CSV-Injection).
 */
export function csvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[";\n\r]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(rows: (string | number)[][]): string {
  return "﻿" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n") + "\r\n";
}
