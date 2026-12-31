"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function WaitingMonitorRefresh() {
  const router = useRouter();
  useEffect(() => {
    const handle = window.setInterval(() => router.refresh(), 15000);
    return () => window.clearInterval(handle);
  }, [router]);
  return null;
}

export function WaitMinutes({ since }: { since: string }) {
  const [minutes, setMinutes] = useState(0);
  useEffect(() => {
    const update = () => setMinutes(Math.max(0, Math.round((Date.now() - new Date(since).getTime()) / 60000)));
    update();
    const handle = window.setInterval(update, 30000);
    return () => window.clearInterval(handle);
  }, [since]);
  return <>pritje {minutes} min</>;
}
