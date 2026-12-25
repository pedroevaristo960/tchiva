"use client";

import { LoaderCircle } from "lucide-react";
import { useLinkStatus } from "next/link";

/** Colocar dentro de um <Link>: mostra que o toque foi recebido em ligações lentas. */
export function LinkPending({ className = "" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <LoaderCircle
      aria-hidden
      className={`size-4 shrink-0 text-brand transition-opacity delay-100 ${
        pending ? "animate-spin opacity-100" : "opacity-0"
      } ${className}`}
    />
  );
}
