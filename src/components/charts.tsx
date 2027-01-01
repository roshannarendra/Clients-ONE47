"use client";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
export function Monthly({ data }: { data: { label: string; completed: number }[] }) {
  return (
    <div className="h-60" role="img" aria-label={"Tasks completed each month. " + data.map((d) => `${d.label}: ${d.completed}`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 20, right: 4, left: 4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#eceef7" /><XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#dee0ed" }} tick={{ fill: "#5a5f85", fontSize: 13 }} /><YAxis hide allowDecimals={false} domain={[0, (m: number) => Math.max(4, m)]} />
        <Tooltip cursor={{ fill: "#f6f7fb" }} contentStyle={{ borderRadius: 12, border: "1px solid #dee0ed", fontSize: 14 }} formatter={(v) => [String(v), "Completed"]} />
        <Bar dataKey="completed" fill="#3a4efb" radius={[6, 6, 0, 0]} maxBarSize={44} isAnimationActive={false}><LabelList dataKey="completed" position="top" fill="#0d0f1c" fontSize={13} /></Bar>
      </BarChart></ResponsiveContainer>
    </div>
  );
}
