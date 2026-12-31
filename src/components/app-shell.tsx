"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bell,
  CalendarDays,
  Clock3,
  ChevronLeft,
  Command,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PawPrint,
  Pill,
  ShoppingBag,
  Plus,
  Search,
  Settings,
  Shield,
  Stethoscope,
  Syringe,
  Scissors,
  BedDouble,
  Scan,
  Sun,
  Users,
  BarChart3,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { roleLabel } from "@/lib/labels";
import type { SessionUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { cn } from "cn";

const nav = [
  { href: "/paneli", label: "Paneli", icon: LayoutDashboard },
  { href: "/njoftimet", label: "Njoftimet", icon: Bell },
  { href: "/detyrat", label: "Detyrat", icon: FileText },
  { href: "/asistenti", label: "Asistenti", icon: Search },
  { href: "/takimet", label: "Kalendari", icon: CalendarDays },
  { href: "/pritja", label: "Salla e pritjes", icon: Clock3 },
  { href: "/pacientet", label: "Kafshët", icon: PawPrint },
  { href: "/klientet", label: "Pronarët", icon: Users },
  { href: "/vizitat", label: "Vizitat", icon: Stethoscope },
  { href: "/vaksinat", label: "Vaksinat", icon: Syringe },
  { href: "/kirurgjia", label: "Kirurgjia", icon: Scissors },
  { href: "/hospitalizimi", label: "Hospitalizimi", icon: BedDouble },
  { href: "/laboratori", label: "Laboratori", icon: FlaskConical },
  { href: "/imazheria", label: "Imazheria", icon: Scan },
  { href: "/farmacia", label: "Farmacia", icon: Pill },
  { href: "/petshop", label: "Pet Shop", icon: ShoppingBag },
  { href: "/faturat", label: "Financat", icon: FileText },
  { href: "/raportet", label: "Raportet", icon: BarChart3 },
  { href: "/auditi", label: "Auditimi", icon: Shield },
  { href: "/cilesimet", label: "Konfigurime", icon: Settings },
];

type SearchHit = { id: string; type: string; title: string; subtitle: string; href: string };
type Notice = { id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string };

export function AppShell({
  user,
  allowedHrefs,
  children,
}: {
  user: SessionUser;
  allowedHrefs: string[];
  children: React.ReactNode;
}) {
  const visibleNav = nav.filter((item) => allowedHrefs.includes(item.href));
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const reduce = useReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticeOpen, setNoticeOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    fetch("/api/notifications")
      .then((response) => response.json())
      .then((data) => setNotices(data.notifications ?? []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const handle = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((response) => response.json())
        .then((data) => setHits(data.results ?? []))
        .catch(() => setHits([]));
    }, 180);
    return () => clearTimeout(handle);
  }, [query]);

  const unread = notices.filter((item) => !item.readAt).length;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center gap-3 px-4 py-5", collapsed && "justify-center px-2")}>
        <BrandMark collapsed={collapsed} />
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {visibleNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                collapsed && "justify-center px-2",
              )}
            >
              <Icon className="size-4" />
              {!collapsed && item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="hidden w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-muted lg:flex"
        >
          <ChevronLeft className={cn("size-4 transition-transform", collapsed && "rotate-180")} />
          {!collapsed && "Palos menunë"}
        </button>
      </div>
    </div>
  );

  const quickActions = useMemo(
    () => [
      { label: "Takim i ri", href: "/takimet?new=1" },
      { label: "Pacientët", href: "/pacientet" },
      { label: "Faturat e hapura", href: "/faturat" },
    ],
    [],
  );

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function markRead() {
    await fetch("/api/notifications", { method: "POST" });
    setNotices((items) => items.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
    toast.success("Njoftimet u shënuan si të lexuara.");
  }

  return (
    <div className="flex min-h-screen bg-background">
      <motion.aside
        animate={{ width: collapsed ? 84 : 260 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 280, damping: 30 }}
        className="sticky top-0 hidden h-screen border-r border-sidebar-border bg-sidebar lg:block"
      >
        {sidebar}
      </motion.aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Menuja</SheetTitle>
          </SheetHeader>
          {sidebar}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-background/85 px-4 py-3 backdrop-blur md:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Hap menunë">
            <Menu />
          </Button>
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-card px-3 text-sm text-muted-foreground shadow-sm"
          >
            <Search className="size-4" />
            <span className="truncate">Kërko pacient, klient ose faturë…</span>
            <span className="ml-auto hidden items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] md:inline-flex">
              <Command className="size-3" /> K
            </span>
          </button>
          <div className="hidden items-center gap-2 md:flex">
            {quickActions.map((action) => (
              <Button key={action.href} variant="outline" size="sm" onClick={() => router.push(action.href)}>
                <Plus className="size-3.5" />
                {action.label}
              </Button>
            ))}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Ndrysho temën"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Sun className="size-4 dark:hidden" />
            <Moon className="hidden size-4 dark:block" />
          </Button>
          <div className="relative">
            <Button variant="ghost" size="icon" aria-label="Njoftimet" onClick={() => setNoticeOpen((value) => !value)}>
              <Bell className="size-4" />
              {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />}
            </Button>
            <AnimatePresence>
              {noticeOpen && (
                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, y: 6 }}
                  transition={{ type: "spring", stiffness: 320, damping: 26 }}
                  className="absolute right-0 mt-2 w-80 rounded-2xl border bg-popover p-3 shadow-xl"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-medium">Njoftimet</p>
                    <div className="flex items-center gap-2">
                      <Link href="/njoftimet" className="text-xs text-primary" onClick={() => setNoticeOpen(false)}>Hap qendrën</Link>
                      <button type="button" className="text-xs text-primary" onClick={markRead}>
                        Shëno të lexuara
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 space-y-2 overflow-auto">
                    {notices.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted-foreground">Nuk ke njoftime të reja.</p>}
                    {notices.map((notice) => (
                      <Link
                        key={notice.id}
                        href={notice.href ?? "/paneli"}
                        onClick={() => setNoticeOpen(false)}
                        className="block rounded-xl bg-muted/60 px-3 py-2"
                      >
                        <p className="text-sm font-medium">{notice.title}</p>
                        <p className="text-xs text-muted-foreground">{notice.body}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(notice.createdAt)}</p>
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium">{user.fullName}</p>
            <p className="text-[11px] text-muted-foreground">
              {roleLabel[user.role]} · {user.clinicName}
            </p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Dil" onClick={logout}>
            <LogOut className="size-4" />
          </Button>
        </header>
        <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
      </div>

      <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="sr-only">
            <DialogTitle>Kërkimi i shpejtë</DialogTitle>
            <DialogDescription>Kërko në klinikë ose hap një faqe</DialogDescription>
          </DialogHeader>
          <div className="border-b px-3 py-2">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Shkruaj për të kërkuar…"
              className="h-10 w-full bg-transparent text-sm outline-none"
            />
          </div>
          <div className="max-h-80 overflow-auto p-2">
            <p className="px-2 py-1 text-xs text-muted-foreground">Faqet</p>
            {visibleNav
              .filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()) || query.trim().length < 2)
              .map((item) => (
                <button
                  key={item.href}
                  type="button"
                  className="flex w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => {
                    setCommandOpen(false);
                    router.push(item.href);
                  }}
                >
                  {item.label}
                </button>
              ))}
            {query.trim().length >= 2 && (
              <>
                <p className="mt-2 px-2 py-1 text-xs text-muted-foreground">Rezultatet</p>
                {hits.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">Nuk u gjet asnjë rezultat.</p>}
                {hits.map((hit) => (
                  <button
                    key={`${hit.type}-${hit.id}`}
                    type="button"
                    className="flex w-full flex-col rounded-xl px-3 py-2 text-left hover:bg-muted"
                    onClick={() => {
                      setCommandOpen(false);
                      router.push(hit.href);
                    }}
                  >
                    <span className="text-sm font-medium">{hit.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {hit.type} · {hit.subtitle}
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
