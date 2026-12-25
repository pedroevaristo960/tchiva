"use client";

import { CloudOff } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { RetryButton } from "@/components/retry-button";

export default function ErrorPage({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="shell py-12 lg:py-20" role="alert">
      <CloudOff className="size-10 text-ink-subtle" strokeWidth={1.5} aria-hidden />
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Não conseguimos abrir esta página</h1>
      <p className="mt-2 max-w-prose text-ink-muted">
        O catálogo não respondeu. Pode ser da sua ligação ou do nosso lado. Tente de novo dentro de momentos.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <RetryButton onRetry={unstable_retry} />
        <Link href="/pesquisa" className="btn btn-quiet">
          Ir para a pesquisa
        </Link>
      </div>
    </div>
  );
}
