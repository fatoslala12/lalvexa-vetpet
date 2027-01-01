"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReducedMotion } from "framer-motion";
import { formatMoney, formatNumber } from "@/lib/format";

export function RevenueChart({ data }: { data: { label: string; value: number }[] }) {
  const reduce = useReducedMotion();
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#14B8A6" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.08} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
          <YAxis tickLine={false} axisLine={false} fontSize={11} width={48} />
          <Tooltip
            formatter={(value) => [formatMoney(Number(value)), "Të ardhura"]}
            contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#0D766E"
            fill="url(#revenue)"
            strokeWidth={2}
            isAnimationActive={!reduce}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VisitsChart({ data }: { data: { label: string; value: number }[] }) {
  const reduce = useReducedMotion();
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.08} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={28} />
          <Tooltip
            formatter={(value) => [Number(value), "Vizita"]}
            contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }}
          />
          <Bar dataKey="value" fill="#0D766E" radius={[8, 8, 0, 0]} isAnimationActive={!reduce} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarListChart({ data, money }: { data: { label: string; value: number }[]; money?: boolean }) {
  const longLabels = data.some((row) => row.label.length > 8);
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        {longLabels ? (
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 12 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="currentColor" opacity={0.08} />
            <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
            <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} fontSize={11} width={148} />
            <Tooltip formatter={(value) => [money ? formatMoney(Number(value)) : formatNumber(Number(value)), "Vlera"]} />
            <Bar dataKey="value" fill="#0D766E" radius={[0, 8, 8, 0]} isAnimationActive={false} />
          </BarChart>
        ) : (
          <BarChart data={data} margin={{ bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.08} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval={0} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={36} />
            <Tooltip formatter={(value) => [money ? formatMoney(Number(value)) : formatNumber(Number(value)), "Vlera"]} />
            <Bar dataKey="value" fill="#0D766E" radius={[8, 8, 0, 0]} isAnimationActive={false} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export function CompareChart({ data }: { data: { label: string; current: number; previous: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.08} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={48} />
          <Tooltip />
          <Legend />
          <Bar dataKey="current" name="Aktuale" fill="#0D766E" radius={[8, 8, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="previous" name="E mëparshme" fill="#94A3B8" radius={[8, 8, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
