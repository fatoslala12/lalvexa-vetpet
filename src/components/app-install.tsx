"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void> };

function installedSnapshot() {
  return window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
}

export function AppInstall() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const standalone = useSyncExternalStore(() => () => undefined, installedSnapshot, () => false);
  const iosHint = useSyncExternalStore(() => () => undefined, () => /iphone|ipad|ipod/i.test(navigator.userAgent), () => false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    if (installedSnapshot() || window.localStorage.getItem("lalvexa-install-dismissed") === "1") return;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (standalone) return null;

  return (
    <div className="px-1 py-1">
      {installEvent && (
        <button
          type="button"
          className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
          onClick={async () => {
            await installEvent.prompt();
            setInstallEvent(null);
            window.localStorage.setItem("lalvexa-install-dismissed", "1");
          }}
        >
          Instalo aplikacionin
        </button>
      )}
      {iosHint && !installEvent && (
        <p className="px-3 py-2 text-xs text-muted-foreground">Në iPhone: Share, pastaj Add to Home Screen.</p>
      )}
    </div>
  );
}
