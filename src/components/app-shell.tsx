"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  Clock3,
  Command,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PawPrint,
  Pill,
  Plus,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Star,
  Stethoscope,
  Sun,
  Syringe,
  Scissors,
  BedDouble,
  Scan,
  Users,
  BarChart3,
  WifiOff,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { AppInstall } from "@/components/app-install";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { roleLabel } from "@/lib/labels";
import type { SessionUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { cn } from "cn";

const groups = [
  {
    title: "Puna e përditshme",
    items: [
      { href: "/paneli", label: "Paneli", icon: LayoutDashboard },
      { href: "/takimet", label: "Kalendari", icon: CalendarDays },
      { href: "/pritja", label: "Salla e pritjes", icon: Clock3 },
      { href: "/detyrat", label: "Detyrat", icon: FileText },
      { href: "/njoftimet", label: "Njoftimet", icon: Bell },
    ],
  },
  {
    title: "Menaxhimi klinik",
    items: [
      { href: "/pacientet", label: "Kafshët", icon: PawPrint },
      { href: "/klientet", label: "Pronarët", icon: Users },
      { href: "/vizitat", label: "Vizitat", icon: Stethoscope },
      { href: "/vaksinat", label: "Vaksinat", icon: Syringe },
      { href: "/laboratori", label: "Laboratori", icon: FlaskConical },
      { href: "/kirurgjia", label: "Kirurgjia", icon: Scissors },
      { href: "/hospitalizimi", label: "Hospitalizimi", icon: BedDouble },
      { href: "/imazheria", label: "Imazheria", icon: Scan },
      { href: "/asistenti", label: "Asistenti", icon: Search },
    ],
  },
  {
    title: "Administrimi",
    items: [
      { href: "/farmacia", label: "Farmacia dhe magazina", icon: Pill },
      { href: "/petshop", label: "Pet Shop", icon: ShoppingBag },
      { href: "/faturat", label: "Financat", icon: FileText },
      { href: "/raportet", label: "Raportet", icon: BarChart3 },
    ],
  },
  {
    title: "Sistemi",
    items: [
      { href: "/cilesimet", label: "Konfigurimet", icon: Settings },
      { href: "/cilesimet#personeli", label: "Stafi", icon: Users },
      { href: "/auditi", label: "Auditimi", icon: Shield },
    ],
  },
];

const nav = groups.flatMap((group) => group.items);

type SearchHit = { id: string; type: string; title: string; subtitle: string; href: string };
type Notice = { id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string };

export function AppShell({
  user,
  allowedHrefs,
  branches,
  actions,
  children,
}: {
  user: SessionUser;
  allowedHrefs: string[];
  branches: { id: string; name: string }[];
  actions: { patients: boolean; appointments: boolean; invoices: boolean; pharmacy: boolean; visits: boolean };
  children: React.ReactNode;
}) {
  const visibleNav = nav.filter((item) => item.href.includes("#") ? allowedHrefs.includes(item.href) : allowedHrefs.includes(item.href));
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const collapsed = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("lalvexa-sidebar", onStoreChange);
      return () => window.removeEventListener("lalvexa-sidebar", onStoreChange);
    },
    () => window.localStorage.getItem("lalvexa-sidebar") === "collapsed",
    () => false,
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [activeHit, setActiveHit] = useState(0);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [online, setOnline] = useState(true);
  const [branchId, setBranchId] = useState("");
  const [sessionSoon, setSessionSoon] = useState(false);

  useEffect(() => {
    const storedFavorites = JSON.parse(window.localStorage.getItem("lalvexa-favorites") || "[]") as string[];
    const storedBranch = window.localStorage.getItem("lalvexa-branch") || "";
    const storedRecent = JSON.parse(window.localStorage.getItem("lalvexa-recent") || "[]") as Array<string | { href: string }>;
    queueMicrotask(() => {
      setFavorites(storedFavorites);
      setBranchId(storedBranch);
      setRecent(storedRecent.map((item) => typeof item === "string" ? item : item.href));
    });
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    const syncOnline = () => setOnline(navigator.onLine);
    window.addEventListener("keydown", onKey);
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  useEffect(() => {
    const label = visibleNav.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.label ?? "Faqe";
    const previous = JSON.parse(window.localStorage.getItem("lalvexa-recent") || "[]") as Array<string | { href: string }>;
    const hrefs = previous.map((item) => typeof item === "string" ? item : item.href);
    const next = [pathname, ...hrefs.filter((item) => item !== pathname)].slice(0, 6);
    window.localStorage.setItem("lalvexa-recent", JSON.stringify(next.map((href) => ({ href, label: href === pathname ? label : href }))));
    queueMicrotask(() => setRecent(next));
  }, [pathname, visibleNav]);

  useEffect(() => {
    fetch("/api/notifications")
      .then((response) => response.json())
      .then((data) => setNotices(data.notifications ?? []))
      .catch(() => undefined);
  }, [pathname]);

  useEffect(() => {
    const expires = new Date(user.sessionExpiresAt).getTime();
    const tick = () => setSessionSoon(expires - Date.now() < 30 * 60 * 1000);
    const initial = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [user.sessionExpiresAt]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const handle = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((response) => response.json())
        .then((data) => {
          setHits(data.results ?? []);
          setActiveHit(0);
        })
        .catch(() => setHits([]));
    }, 180);
    return () => clearTimeout(handle);
  }, [query]);

  const unread = notices.filter((item) => !item.readAt).length;
  const current = visibleNav.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const quickActions = [
    actions.appointments ? { label: "Krijo takim", href: "/takimet?new=1" } : null,
    actions.patients ? { label: "Regjistro kafshë", href: "/pacientet?new=1" } : null,
    actions.invoices ? { label: "Faturat", href: "/faturat" } : null,
    actions.pharmacy && !actions.visits ? { label: "Produktet", href: "/farmacia" } : null,
  ].filter((item): item is { label: string; href: string } => Boolean(item)).slice(0, 2);

  const mobilePrimary = [
    allowedHrefs.includes("/paneli") ? { href: "/paneli", label: "Paneli", icon: LayoutDashboard } : null,
    allowedHrefs.includes("/takimet") ? { href: "/takimet", label: "Kalendari", icon: CalendarDays } : null,
    allowedHrefs.includes("/pacientet") ? { href: "/pacientet", label: "Kafshët", icon: PawPrint } : allowedHrefs.includes("/farmacia") ? { href: "/farmacia", label: "Magazinë", icon: Pill } : allowedHrefs.includes("/faturat") ? { href: "/faturat", label: "Financa", icon: FileText } : null,
    { href: "/njoftimet", label: "Njoftime", icon: Bell },
  ].filter((item): item is { href: string; label: string; icon: typeof Bell } => Boolean(item));

  const paletteItems = useMemo(() => {
    const pages = visibleNav
      .filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()) || query.trim().length < 2)
      .map((item) => ({ id: item.href, type: "Modul", title: item.label, subtitle: "Hap faqen", href: item.href }));
    const commands = [
      actions.patients ? { id: "new-patient", type: "Veprim", title: "Regjistro kafshë", subtitle: "Hap regjistrimin", href: "/pacientet?new=1" } : null,
      actions.appointments ? { id: "new-appointment", type: "Veprim", title: "Krijo takim", subtitle: "Hap kalendarin", href: "/takimet?new=1" } : null,
      actions.visits ? { id: "open-visit", type: "Veprim", title: "Hap vizitat", subtitle: "Lista e vizitave", href: "/vizitat" } : null,
      actions.pharmacy ? { id: "new-product", type: "Veprim", title: "Regjistro produkt", subtitle: "Hap magazinën", href: "/farmacia?tab=produktet&new=1" } : null,
      actions.invoices ? { id: "new-invoice", type: "Veprim", title: "Hap financat", subtitle: "Faturat dhe pagesat", href: "/faturat" } : null,
    ].filter((item): item is SearchHit => Boolean(item) && (query.trim().length < 2 || item!.title.toLowerCase().includes(query.trim().toLowerCase())));
    return [...commands, ...pages, ...(query.trim().length >= 2 ? hits : [])];
  }, [actions, hits, query, visibleNav]);

  function toggleCollapsed() {
    window.localStorage.setItem("lalvexa-sidebar", collapsed ? "open" : "collapsed");
    window.dispatchEvent(new Event("lalvexa-sidebar"));
  }

  function toggleFavorite() {
    const next = favorites.includes(pathname) ? favorites.filter((item) => item !== pathname) : [pathname, ...favorites].slice(0, 8);
    setFavorites(next);
    window.localStorage.setItem("lalvexa-favorites", JSON.stringify(next));
  }

  async function logout() {
    window.localStorage.removeItem("lalvexa-recent-searches");
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function markRead() {
    await fetch("/api/notifications", { method: "POST" });
    setNotices((items) => items.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
    toast.success("Njoftimet u shënuan si të lexuara.");
  }

  function openHit(href: string) {
    if (query.trim().length >= 2) {
      const previous = JSON.parse(window.localStorage.getItem("lalvexa-recent-searches") || "[]") as string[];
      window.localStorage.setItem("lalvexa-recent-searches", JSON.stringify([query.trim(), ...previous.filter((item) => item !== query.trim())].slice(0, 5)));
    }
    setCommandOpen(false);
    router.push(href);
  }

  const sidebar = (
    <div className="app-sidebar flex h-full flex-col">
      <div className={cn("flex items-center px-3 py-3", collapsed && "justify-center px-2")}>
        <div className={cn("rounded-xl bg-white px-2 py-1 shadow-sm", collapsed && "px-1")}>
          <BrandMark collapsed={collapsed} />
        </div>
      </div>
      {!collapsed && (
        <div className="space-y-2 px-3 pb-3">
          <p className="truncate px-2 text-xs text-muted-foreground">{user.clinicName}</p>
          {branches.length > 0 && (
            <label className="block px-1 text-xs text-muted-foreground">
              Dega aktive
              <select
                className="mt-1 h-9 w-full rounded-lg border bg-background px-2 text-sm text-foreground"
                value={branchId}
                onChange={(event) => {
                  setBranchId(event.target.value);
                  window.localStorage.setItem("lalvexa-branch", event.target.value);
                  const url = new URL(window.location.href);
                  if (event.target.value) url.searchParams.set("branchId", event.target.value);
                  else url.searchParams.delete("branchId");
                  router.push(`${url.pathname}${url.search}`);
                }}
              >
                <option value="">Të gjitha degët</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      <nav className="flex-1 space-y-4 overflow-auto px-2 pb-3">
        {groups.map((group) => {
          const items = group.items.filter((item) => allowedHrefs.includes(item.href));
          if (items.length === 0) return null;
          return (
            <div key={group.title}>
              {!collapsed && <p className="nav-group px-3 pb-1 text-[11px] font-semibold uppercase">{group.title}</p>}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  const link = (
                    <Link
                      href={item.href}
                      onClick={() => { setMobileOpen(false); setMoreOpen(false); }}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm transition-all duration-200",
                        active ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        collapsed && "justify-center px-2",
                      )}
                    >
                      <Icon className="size-4" />
                      {!collapsed && item.label}
                    </Link>
                  );
                  if (!collapsed) return <div key={item.href}>{link}</div>;
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger render={link} />
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
          );
        })}
        {!collapsed && favorites.length > 0 && (
          <div>
            <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Të preferuarat</p>
            {favorites.filter((href) => allowedHrefs.some((allowed) => href === allowed || href.startsWith(`${allowed.split("#")[0]}/`))).map((href) => (
              <Link key={href} href={href} className="block rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted">{visibleNav.find((item) => href === item.href || href.startsWith(`${item.href.split("#")[0]}/`))?.label ?? href}</Link>
            ))}
          </div>
        )}
        {!collapsed && recent.length > 0 && (
          <div>
            <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Të hapura së fundmi</p>
            {recent.filter((href) => allowedHrefs.some((allowed) => href === allowed.split("#")[0] || href.startsWith(`${allowed.split("#")[0]}/`))).map((href) => (
              <Link key={href} href={href} className="block rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted">{visibleNav.find((item) => href === item.href.split("#")[0] || href.startsWith(`${item.href.split("#")[0]}/`))?.label ?? "Faqe"}</Link>
            ))}
          </div>
        )}
      </nav>
      <div className="border-t p-2">
        <button type="button" onClick={toggleCollapsed} className="hidden w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted lg:flex">
          <ChevronLeft className={cn("size-4 transition-transform duration-200", collapsed && "rotate-180")} />
          {!collapsed && "Palos menunë"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className={cn("app-sidebar sticky top-0 hidden h-screen shrink-0 border-r transition-[width] duration-300 lg:block", collapsed ? "w-[72px]" : "w-[248px]")}>
        {sidebar}
      </aside>

      <Sheet open={mobileOpen || moreOpen} onOpenChange={(open) => { setMobileOpen(open); setMoreOpen(open); }}>
        <SheetContent side="left" className="app-sidebar w-80 border-0 p-0">
          <SheetHeader className="sr-only"><SheetTitle>Menuja</SheetTitle></SheetHeader>
          {sidebar}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="app-header sticky top-0 z-30 border-b px-3 py-2 backdrop-blur-xl md:px-4">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Hap menunë">
              <Menu />
            </Button>
            <div className="hidden min-w-0 max-w-40 2xl:block">
              <p className="truncate text-xs text-muted-foreground">{user.clinicName}{branchId ? ` · ${branches.find((branch) => branch.id === branchId)?.name ?? ""}` : ""}</p>
              <p className="truncate text-sm font-medium">{current?.label ?? "LalVexa VetPet"}</p>
            </div>
            <button type="button" onClick={() => setCommandOpen(true)} className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-card/90 px-3 text-sm text-muted-foreground shadow-sm transition hover:border-primary/40">
              <Search className="size-4 shrink-0" />
              <span className="truncate">Kërko kafshë, pronar, mikroçip ose faturë…</span>
              <span className="ml-auto hidden items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] lg:inline-flex"><Command className="size-3" /> K</span>
            </button>
            <div className="hidden items-center gap-1.5 2xl:flex">
              {quickActions.map((action) => (
                <Button key={action.href} variant="outline" size="sm" className="rounded-full" onClick={() => router.push(action.href)}>
                  <Plus className="size-3.5" />
                  {action.label}
                </Button>
              ))}
            </div>
            <Button variant="ghost" size="icon" aria-label={favorites.includes(pathname) ? "Hiq nga të preferuarat" : "Shto te të preferuarat"} onClick={toggleFavorite}>
              <Star className={cn("size-4", favorites.includes(pathname) && "fill-current text-primary")} />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Ndrysho temën" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
              <Sun className="size-4 dark:hidden" />
              <Moon className="hidden size-4 dark:block" />
            </Button>
            <div className="relative">
              <Button variant="ghost" size="icon" aria-label="Njoftimet" onClick={() => setNoticeOpen((value) => !value)}>
                <Bell className="size-4" />
                {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />}
              </Button>
              {noticeOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border bg-popover p-3 shadow-lg">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-medium">Njoftimet</p>
                    <Link href="/njoftimet" className="text-xs text-primary" onClick={() => setNoticeOpen(false)}>Hap qendrën</Link>
                  </div>
                  <button type="button" className="mb-2 text-xs text-primary" onClick={markRead}>Shëno të lexuara</button>
                  <div className="max-h-80 space-y-2 overflow-auto">
                    {notices.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted-foreground">Nuk ke njoftime të reja.</p>}
                    {notices.map((notice) => (
                      <Link key={notice.id} href={notice.href ?? "/njoftimet"} onClick={() => setNoticeOpen(false)} className="block rounded-lg bg-muted/60 px-3 py-2">
                        <p className="text-sm font-medium">{notice.title}</p>
                        <p className="text-xs text-muted-foreground">{notice.body}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(notice.createdAt)}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="relative">
              <button type="button" className="hidden max-w-36 text-right sm:block" onClick={() => setProfileOpen((value) => !value)}>
                <p className="truncate text-sm font-medium">{user.fullName}</p>
                <p className="truncate text-[11px] text-muted-foreground">{roleLabel[user.role]}</p>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border bg-popover p-2 shadow-lg">
                  <Link href="/cilesimet-llogarise" className="block rounded-lg px-3 py-2 text-sm hover:bg-muted" onClick={() => setProfileOpen(false)}>Llogaria ime</Link>
                  <AppInstall />
                  <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted" onClick={logout}>
                    <LogOut className="size-4" /> Dil
                  </button>
                </div>
              )}
            </div>
          </div>
          {!online && <p className="mt-2 flex items-center gap-2 text-sm text-warning"><WifiOff className="size-4" /> Nuk ka lidhje. Ndryshimet nuk ruhen derisa të kthehet interneti.</p>}
          {sessionSoon && <p className="mt-2 text-sm text-warning">Sesioni skadon së shpejti. Ruaj punën dhe hyr përsëri nëse të kërkohet.</p>}
        </header>
        <main className="app-main flex-1 px-3 py-3 pb-24 md:px-4 lg:pb-4">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="grid grid-cols-5">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={cn("flex min-h-14 flex-col items-center justify-center gap-1 text-[11px]", active ? "text-primary" : "text-muted-foreground")}>
                <Icon className="size-5" />
                {item.label}
              </Link>
            );
          })}
          <button type="button" className="flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground" onClick={() => setMoreOpen(true)}>
            <MoreHorizontal className="size-5" />
            Më shumë
          </button>
        </div>
      </nav>

      {quickActions[0] && (
        <button type="button" onClick={() => router.push(quickActions[0].href)} className="fixed right-4 bottom-20 z-30 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md lg:hidden" aria-label={quickActions[0].label}>
          <Plus className="size-5" />
        </button>
      )}

      <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Kërkimi i shpejtë</DialogTitle>
            <DialogDescription>Kërko në klinikë ose hap një faqe</DialogDescription>
          </DialogHeader>
          <div className="border-b px-3 py-2">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActiveHit((value) => Math.min(value + 1, Math.max(paletteItems.length - 1, 0)));
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActiveHit((value) => Math.max(value - 1, 0));
                }
                if (event.key === "Enter" && paletteItems[activeHit]) {
                  event.preventDefault();
                  openHit(paletteItems[activeHit].href);
                }
              }}
              placeholder="Kërko ose shkruaj një veprim…"
              className="h-11 w-full bg-transparent text-base outline-none"
            />
          </div>
          <div className="max-h-96 overflow-auto p-2">
            {paletteItems.length === 0 && <p className="px-3 py-6 text-sm text-muted-foreground">Nuk u gjet asnjë rezultat.</p>}
            {paletteItems.map((item, index) => (
              <button
                key={`${item.type}-${item.id}`}
                type="button"
                className={cn("flex w-full flex-col rounded-lg px-3 py-2 text-left", index === activeHit ? "bg-accent" : "hover:bg-muted")}
                onClick={() => openHit(item.href)}
              >
                <span className="text-sm font-medium">{item.title}</span>
                <span className="text-xs text-muted-foreground">{item.type} · {item.subtitle}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
