import { ExternalLink, Globe, LifeBuoy, Mail, MessageCircle, MonitorSmartphone, Phone, type LucideIcon } from "lucide-react";
import type { ContactAction, ContactKind } from "@/lib/contact";

const ICONS: Record<ContactKind, LucideIcon> = {
  phone: Phone,
  whatsapp: MessageCircle,
  portal: MonitorSmartphone,
  email: Mail,
  support: LifeBuoy,
  website: Globe,
};

const external = { target: "_blank", rel: "noopener noreferrer" };

export function ContactList({ actions }: { actions: ContactAction[] }) {
  return (
    <ul className="-mx-2">
      {actions.map((action) => {
        const Icon = ICONS[action.kind];
        return (
          <li key={action.href}>
            <a
              href={action.href}
              {...(action.external && external)}
              className="group flex min-h-14 items-center gap-3 rounded-control px-2 py-2 transition-colors hover:bg-brand-soft/60"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-strong">
                <Icon className="size-5" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold group-hover:text-brand-strong">{action.label}</span>
                <span className="block text-sm wrap-anywhere text-ink-muted">{action.detail}</span>
                {action.caution && <span className="block text-[0.8125rem] text-review">{action.caution}</span>}
              </span>
              {action.external && (
                <ExternalLink className="size-4 shrink-0 text-ink-subtle" aria-label="abre num novo separador" />
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Barra fixa no telemóvel com as duas ações mais úteis. A página reserva espaço para ela. */
export function ContactBar({ actions }: { actions: ContactAction[] }) {
  return (
    <div data-contact-bar className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
      <div className="flex gap-3">
        {actions.slice(0, 2).map((action, index) => {
          const Icon = ICONS[action.kind];
          return (
            <a
              key={action.href}
              href={action.href}
              {...(action.external && external)}
              className={`btn min-w-0 flex-1 ${index === 0 ? "btn-primary" : "btn-quiet"}`}
            >
              <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
              {action.label}
            </a>
          );
        })}
      </div>
    </div>
  );
}
