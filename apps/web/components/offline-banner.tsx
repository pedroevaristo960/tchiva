"use client";

import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";

function subscribe(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

export function OfflineBanner() {
  const online = useOnline();
  return (
    <div role="status" className="no-print">
      {!online && (
        <p className="flex items-center justify-center gap-2 bg-review-soft px-4 py-2 text-center text-sm font-medium text-review">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          Sem ligação à internet. O que já está aberto continua disponível, mas pode estar desatualizado.
        </p>
      )}
    </div>
  );
}
