"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, MessageCircle, PawPrint, UserRound } from "lucide-react";
import { PortalInstall } from "@/components/portal-install";

const links = [
  { href: "/portali", label: "Kreu", icon: Home },
  { href: "/portali/takimet", label: "Takimet", icon: CalendarDays },
  { href: "/portali/kafshet", label: "Kafshët", icon: PawPrint },
  { href: "/portali/mesazhet", label: "Mesazhet", icon: MessageCircle },
  { href: "/portali/llogaria", label: "Llogaria", icon: UserRound },
];

export function PortalShell({ clinicName, children }: { clinicName: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="portal-app min-h-screen bg-[#f4f7f6] text-[#172334]">
      <header className="mx-auto flex max-w-lg items-center justify-between px-4 pt-5 pb-2">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-[#0d766e] uppercase">LalVexa VetPet</p>
          <p className="text-sm text-[#526274]">{clinicName}</p>
        </div>
        <PortalInstall />
      </header>
      <main className="mx-auto max-w-lg px-4 pt-2 pb-28">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-[#e2e8f0] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-2 py-2">
          {links.map((link) => {
            const active = link.href === "/portali" ? pathname === "/portali" : pathname.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link key={link.href} href={link.href} className={`flex min-h-11 flex-col items-center gap-1 rounded-xl py-2 text-[11px] ${active ? "bg-[#e7f6f4] text-[#0d766e]" : "text-[#526274]"}`}>
                <Icon className="size-5" />
                {link.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
