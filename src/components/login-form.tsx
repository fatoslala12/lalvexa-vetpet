"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const demoAccounts = [
  { email: "admin@lalvexa.al", role: "Super Administrator" },
  { email: "elira.hoxha@luna.vet", role: "Administrator Klinike" },
  { email: "arben.kola@luna.vet", role: "Mjek Veterinar" },
  { email: "tea.dervishi@luna.vet", role: "Recepsionist" },
  { email: "ana.leka@luna.vet", role: "Pronar Kafshe" },
  { email: "bledar.shala@drin.vet", role: "Mjek, Klinika Drin" },
];

export function LoginForm() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [email, setEmail] = useState("elira.hoxha@luna.vet");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch(needsCode ? "/api/auth/login/2fa" : "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(needsCode ? { code } : { email, password }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Hyrja dështoi. Provo përsëri.");
      toast.error(data.error ?? "Hyrja dështoi.");
      return;
    }
    if (data.twoFactor) {
      setNeedsCode(true);
      return;
    }
    toast.success("Mirë se erdhe në LalVexa VetPet.");
    router.push(data.redirect ?? "/paneli");
    router.refresh();
  }

  return (
    <motion.form
      onSubmit={onSubmit}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 24 }}
      className="login-panel w-full rounded-[28px] border border-white/70 p-4 sm:p-6"
    >
      <div className="mb-6">
        <p className="text-xs font-medium tracking-[0.18em] text-primary uppercase">LalVexa VetPet</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Hyr në klinikë</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Teknologji për një kujdes më të mirë.
        </p>
      </div>
      <div className="space-y-4">
        {!needsCode && (
          <>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" className="h-11 px-3" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Fjalëkalimi</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="h-11 px-3 pr-10"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                />
                <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground" aria-label={showPassword ? "Fshih fjalëkalimin" : "Shfaq fjalëkalimin"} onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          </>
        )}
        {needsCode && (
          <div className="space-y-2">
            <Label htmlFor="code">Kodi i verifikimit</Label>
            <Input id="code" inputMode="numeric" className="h-10 px-3" value={code} onChange={(event) => setCode(event.target.value)} required />
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? "Duke hyrë…" : "Hyr"}
        </Button>
        <Link href="/harruat-fjalekalimin" className="block text-center text-sm text-primary">Harrova fjalëkalimin</Link>
      </div>
      <div className="mt-4 rounded-2xl bg-muted/70 p-3">
        <p className="text-xs font-medium">Llogaritë e demonstrimit</p>
        <div className="mt-2 space-y-1">
          {demoAccounts.map((account) => (
            <button
              key={account.email}
              type="button"
              className="flex w-full flex-col rounded-lg px-2 py-1.5 text-left text-xs hover:bg-background sm:flex-row sm:items-center sm:justify-between"
              onClick={() => setEmail(account.email)}
            >
              <span className="break-all">{account.email}</span>
              <span className="text-muted-foreground">{account.role}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Fjalëkalimi i demonstrimit jepet veçmas dhe nuk ruhet në kod.
        </p>
      </div>
    </motion.form>
  );
}
