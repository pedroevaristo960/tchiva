"use client";

import { useSyncExternalStore } from "react";
import type { OperatingHours } from "@/lib/api/types";
import { openState } from "@/lib/hours";

function subscribe(notify: () => void) {
  const timer = setInterval(notify, 30_000);
  return () => clearInterval(timer);
}

const currentMinute = () => Math.floor(Date.now() / 60_000);

/** Estado de abertura à hora de Luanda, calculado no dispositivo para não ficar em cache. */
export function OpenStatus({ hours }: { hours: Pick<OperatingHours, "reliable" | "is_24h" | "schedule"> }) {
  const minute = useSyncExternalStore(subscribe, currentMinute, () => null);
  if (minute === null) return <span className="inline-block h-5" />;

  const state = openState(hours, new Date(minute * 60_000));
  if (!state) return null;
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <span aria-hidden className={`size-2.5 rounded-full ${state.open ? "bg-open" : "border-2 border-ink-subtle"}`} />
      {state.open
        ? state.allDay
          ? "Aberto 24 horas"
          : `Em horário de atendimento até às ${state.closes}`
        : `Fechado. Abre ${state.when} às ${state.opens}`}
    </span>
  );
}
