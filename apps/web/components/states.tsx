import type { ReactNode } from "react";
import { CloudOff, SearchX } from "lucide-react";
import { describeError } from "@/lib/api/errors";
import { RetryButton } from "./retry-button";

function StateShell({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="animate-rise rounded-panel border border-line bg-surface px-5 py-8 sm:px-8">
      <div className="mb-4 text-ink-subtle">{icon}</div>
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-2 max-w-prose space-y-4 text-ink-muted">{children}</div>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <StateShell icon={<SearchX className="size-8" strokeWidth={1.5} aria-hidden />} title={title}>
      {children}
    </StateShell>
  );
}

export function ErrorState({ error, children }: { error: unknown; children?: ReactNode }) {
  const { title, body } = describeError(error);
  return (
    <div role="alert">
      <StateShell icon={<CloudOff className="size-8" strokeWidth={1.5} aria-hidden />} title={title}>
        <p>{body}</p>
        <div className="flex flex-wrap gap-3">
          <RetryButton />
          {children}
        </div>
      </StateShell>
    </div>
  );
}

export function Skeleton({ className }: { className: string }) {
  return <div aria-hidden className={`animate-shimmer rounded-md bg-line ${className}`} />;
}

export function ResultsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status">
      <span className="sr-only">A carregar serviços…</span>
      <Skeleton className="mb-4 h-6 w-40" />
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="rounded-panel border border-line bg-surface p-4 sm:p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-3 h-6 w-3/4" />
            <Skeleton className="mt-3 h-4 w-full" />
            <Skeleton className="mt-5 h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
