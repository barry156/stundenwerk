"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartPoint = { label: string; hours: number };

/** Balkendiagramm Stunden pro Tag. Darunter steht dieselbe Information als Tabelle für Screenreader. */
export function HoursChart({ data }: { data: ChartPoint[] }) {
  return (
    <div className="h-64" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke="#e4e4e7" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} interval="preserveStartEnd" />
          <YAxis tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "#f4f4f5" }}
            formatter={(value) => [
              `${Number(value).toLocaleString("de-DE", { maximumFractionDigits: 1 })} h`,
              "Stunden",
            ]}
          />
          <Bar dataKey="hours" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={40} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
