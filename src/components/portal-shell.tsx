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
    <div className="portal-app min-h-screen bg-[#f7f1e8] text-[#24352f]">
      <header className="mx-auto flex max-w-lg items-center justify-between px-4 pb-2 pt-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#8a5a3b]">LalVexa VetPet</p>
          <p className="text-sm text-[#5d6b64]">{clinicName}</p>
        </div>
        <PortalInstall />
      </header>
      <main className="mx-auto max-w-lg px-4 pb-28 pt-2">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-[#eadfce] bg-[#fffaf4]/95 backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-2 py-2">
          {links.map((link) => {
            const active = link.href === "/portali" ? pathname === "/portali" : pathname.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link key={link.href} href={link.href} className={`flex flex-col items-center gap-1 rounded-2xl py-2 text-[11px] ${active ? "bg-[#e7f3ef] text-[#1f6b5c]" : "text-[#6d7a74]"}`}>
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
