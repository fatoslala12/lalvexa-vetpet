"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export function PlatformHeader({ name }: { name: string }) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0c1828]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="rounded-xl bg-white px-2 py-1">
          <BrandMark />
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="max-w-[10rem] truncate text-sm font-medium text-white sm:max-w-none">{name}</p>
            <p className="text-[11px] text-slate-300">Super Administrator</p>
          </div>
          <Button type="button" variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white" onClick={logout}>
            <LogOut className="size-4" />
            Dil
          </Button>
        </div>
      </div>
    </header>
  );
}
