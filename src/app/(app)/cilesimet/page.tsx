import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { roleLabel } from "@/lib/labels";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function SettingsBody() {
  const user = await requireUser();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cilësimet</h1>
        <p className="text-sm text-muted-foreground">Profili i llogarisë dhe i klinikës</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Llogaria</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Emri:</span> {user.fullName}</p>
            <p><span className="text-muted-foreground">Email:</span> {user.email}</p>
            <p><span className="text-muted-foreground">Roli:</span> {roleLabel[user.role]}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle>Klinika</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Emri:</span> {user.clinicName}</p>
            <p><span className="text-muted-foreground">Qyteti:</span> {user.clinicCity}</p>
            <p><span className="text-muted-foreground">Gjuha:</span> Shqip</p>
            <p><span className="text-muted-foreground">Zona kohore:</span> Europe/Tirane</p>
            <p><span className="text-muted-foreground">Monedha:</span> ALL</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <SettingsBody />
    </Suspense>
  );
}
