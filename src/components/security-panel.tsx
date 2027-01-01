"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";

type SessionRow = {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  ip: string | null;
  userAgent: string | null;
  current: boolean;
};

export function SecurityPanel({ totpEnabled }: { totpEnabled: boolean }) {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionsReady, setSessionsReady] = useState(false);
  const [sessionsError, setSessionsError] = useState(false);
  const [showAllSessions, setShowAllSessions] = useState(false);
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [enabled, setEnabled] = useState(totpEnabled);

  async function loadSessions() {
    const response = await fetch("/api/sessions");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setSessionsError(true);
      setSessionsReady(true);
      return;
    }
    setSessionsError(false);
    setSessions(data.sessions ?? []);
    setSessionsReady(true);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/sessions")
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok) {
          setSessionsError(true);
          return;
        }
        setSessions(data.sessions ?? []);
      })
      .catch(() => {
        if (!cancelled) setSessionsError(true);
      })
      .finally(() => {
        if (!cancelled) setSessionsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function revoke(id: string, current: boolean) {
    const response = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Sesioni nuk u mbyll.");
      return;
    }
    if (current) {
      router.push("/");
      router.refresh();
      return;
    }
    toast.success("Sesioni u mbyll.");
    await loadSessions();
  }

  async function revokeOthers() {
    const response = await fetch("/api/sessions", { method: "POST" });
    if (!response.ok) {
      toast.error("Sesionet nuk u mbyllën.");
      return;
    }
    toast.success("Sesionet e tjera u mbyllën.");
    await loadSessions();
  }

  async function start2fa() {
    const response = await fetch("/api/auth/2fa", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "2FA nuk u nis.");
      return;
    }
    setSecret(data.secret);
    setUri(data.uri);
  }

  async function enable2fa() {
    const response = await fetch("/api/auth/2fa", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "Kodi është i pasaktë.");
      return;
    }
    setEnabled(true);
    setSecret("");
    toast.success("Verifikimi me dy hapa u aktivizua.");
  }

  async function disable2fa() {
    const response = await fetch("/api/auth/2fa", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(data.error ?? "2FA nuk u çaktivizua.");
      return;
    }
    setEnabled(false);
    toast.success("Verifikimi me dy hapa u çaktivizua.");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Sesionet aktive</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {!sessionsReady && <p className="text-sm text-muted-foreground">Duke ngarkuar sesionet…</p>}
          {sessionsReady && sessionsError && <p className="text-sm text-muted-foreground">Sesionet nuk u ngarkuan. Provoni përsëri.</p>}
          {sessionsReady && !sessionsError && sessions.length === 0 && <p className="text-sm text-muted-foreground">Nuk ka sesione aktive.</p>}
          {(showAllSessions ? sessions : sessions.slice(0, 4)).map((session) => (
            <div key={session.id} className="rounded-2xl bg-muted/50 px-3 py-2 text-sm">
              <p className="font-medium">{session.current ? "Ky sesion" : session.ip ?? "Pa IP"}</p>
              <p className="text-xs text-muted-foreground">
                Hapur {formatDateTime(session.createdAt)}
                {session.lastSeenAt !== session.createdAt ? ` · Parë ${formatDateTime(session.lastSeenAt)}` : ""}
              </p>
              <Button className="mt-2" size="sm" variant="outline" onClick={() => revoke(session.id, session.current)}>
                Mbyll sesionin
              </Button>
            </div>
          ))}
          {sessions.length > 4 && (
            <Button variant="ghost" onClick={() => setShowAllSessions((value) => !value)}>
              {showAllSessions ? "Shfaq më pak" : `Shfaq të gjitha sesionet (${sessions.length})`}
            </Button>
          )}
          {sessionsReady && sessions.some((session) => !session.current) && (
            <Button variant="outline" onClick={revokeOthers}>Mbyll sesionet e tjera</Button>
          )}
        </CardContent>
      </Card>
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle>Verifikimi me dy hapa</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>{enabled ? "2FA është aktiv." : "2FA është opsional dhe i çaktivizuar."}</p>
          {!enabled && !secret && <Button onClick={start2fa}>Nis konfigurimin</Button>}
          {secret && (
            <div className="space-y-2">
              <p className="break-all text-xs">Çelësi: {secret}</p>
              <p className="break-all text-xs text-muted-foreground">{uri}</p>
              <Label htmlFor="totp">Kodi nga aplikacioni</Label>
              <Input id="totp" value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" />
              <Button onClick={enable2fa}>Aktivizo 2FA</Button>
            </div>
          )}
          {enabled && (
            <div className="space-y-2">
              <Label htmlFor="disable-code">Kodi</Label>
              <Input id="disable-code" value={code} onChange={(event) => setCode(event.target.value)} />
              <Label htmlFor="disable-password">Fjalëkalimi</Label>
              <Input id="disable-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
              <Button variant="outline" onClick={disable2fa}>Çaktivizo 2FA</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
