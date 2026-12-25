import { BadgeCheck, CircleDashed, CircleX, Clock3, FileWarning, type LucideIcon } from "lucide-react";
import type { VerificationStatus } from "@/lib/api/types";
import { STATUS_INFO } from "@/lib/service";

const STYLE: Record<VerificationStatus, { icon: LucideIcon; className: string }> = {
  verified: { icon: BadgeCheck, className: "bg-brand text-white" },
  pending_validation: { icon: Clock3, className: "bg-pending-soft text-pending" },
  needs_review: { icon: FileWarning, className: "bg-review-soft text-review" },
  unverified: { icon: CircleDashed, className: "bg-canvas text-ink-muted" },
  rejected: { icon: CircleX, className: "bg-danger-soft text-danger" },
};

/** Traduz o `verification.status` da API, sem o reinterpretar. */
export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { icon: Icon, className } = STYLE[status] ?? STYLE.unverified;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] leading-none font-semibold whitespace-nowrap ${className}`}>
      <Icon className="size-3.5" strokeWidth={2.25} aria-hidden />
      {(STATUS_INFO[status] ?? STATUS_INFO.unverified).label}
    </span>
  );
}
