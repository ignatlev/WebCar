"use client";

import { formatMoney, formatNumber } from "@/lib/format";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function BarSeriesChart({
  data,
  valueLabel,
  format: formatKind = "number",
  height = 260,
  color = "var(--chart-1)",
}: {
  data: { label: string; value: number }[];
  valueLabel: string;
  format?: "number" | "money";
  height?: number;
  color?: string;
}) {
  const format = (v: number) => (formatKind === "money" ? formatMoney(v).replace(/,00(?=\s*€)/, "") : formatNumber(v));
  return (
    <figure>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%" accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--wc-line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--wc-muted)", fontSize: 12 }} interval="preserveStartEnd" minTickGap={12} />
            <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: "var(--wc-muted)", fontSize: 12 }} tickFormatter={(v) => format(Number(v))} />
            <Tooltip
              cursor={{ fill: "var(--wc-primary-soft)", opacity: 0.6 }}
              formatter={(v) => [format(Number(v)), valueLabel]}
              contentStyle={{ background: "var(--wc-card)", border: "1px solid var(--wc-line)", borderRadius: 12, color: "var(--wc-ink)", fontSize: 13 }}
              labelStyle={{ color: "var(--wc-muted)" }}
            />
            <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{valueLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
