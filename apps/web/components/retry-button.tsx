"use client";

import { RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RetryButton({ onRetry }: { onRetry?: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => (onRetry ? onRetry() : router.refresh()))}
      className="btn btn-primary"
    >
      <RotateCw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden />
      {pending ? "A tentar…" : "Tentar de novo"}
    </button>
  );
}
