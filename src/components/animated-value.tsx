"use client";

import { formatMoney } from "@/lib/format";

export function AnimatedValue({ value, money = false }: { value: number; money?: boolean }) {
  return <span className="inline-block animate-[rise-in_480ms_ease_both]">{money ? formatMoney(value) : value}</span>;
}
