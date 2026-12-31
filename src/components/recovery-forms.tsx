"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [resetPath, setResetPath] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Kërkesa dështoi.");
      return;
    }
    setMessage(data.message);
    setResetPath(data.resetPath ?? "");
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md space-y-4 rounded-3xl border bg-card p-6 shadow-sm">
      <h1 className="text-2xl font-semibold">Rivendos fjalëkalimin</h1>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </div>
      <Button type="submit" className="w-full">Dërgo kërkesën</Button>
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
      {resetPath && <Link href={resetPath} className="block text-sm text-primary">Hap lidhjen e rivendosjes</Link>}
      <Link href="/" className="block text-sm text-primary">Kthehu te hyrja</Link>
    </form>
  );
}

export function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [password, setPassword] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: params.get("token"), password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Rivendosja dështoi.");
      return;
    }
    toast.success("Fjalëkalimi u ndryshua.");
    router.push("/");
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md space-y-4 rounded-3xl border bg-card p-6 shadow-sm">
      <h1 className="text-2xl font-semibold">Fjalëkalim i ri</h1>
      <div className="space-y-2">
        <Label htmlFor="password">Fjalëkalimi i ri</Label>
        <Input id="password" type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
      </div>
      <Button type="submit" className="w-full">Ruaj fjalëkalimin</Button>
    </form>
  );
}
