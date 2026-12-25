import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { serviceHref } from "@/lib/service";
import { LinkPending } from "../link-pending";

/** Linha compacta para listas de descoberta. */
export function ServiceRow({ service, meta }: { service: { id: string; name: string }; meta: string }) {
  return (
    <li>
      <Link
        href={serviceHref(service)}
        prefetch={false}
        className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-brand-soft/50 sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-semibold group-hover:text-brand-strong">{service.name}</span>
          <span className="mt-0.5 block text-sm text-ink-muted">{meta}</span>
        </span>
        <LinkPending />
        <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </li>
  );
}
