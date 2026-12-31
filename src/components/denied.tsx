export function Denied() {
  return (
    <div className="rounded-3xl border bg-card px-6 py-16 text-center shadow-sm">
      <h1 className="text-xl font-semibold">Nuk ke leje për këtë faqe</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Roli yt nuk e lejon këtë veprim. Nëse mendon se është gabim, kontakto administratorin e klinikës.
      </p>
    </div>
  );
}
