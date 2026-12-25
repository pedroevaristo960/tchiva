import type { ServiceDetail } from "./api/types";
import { formatPhone } from "./service";

export type ContactKind = "phone" | "whatsapp" | "email" | "portal" | "support" | "website";

export type ContactAction = {
  kind: ContactKind;
  label: string;
  detail: string;
  href: string;
  external: boolean;
  /** Ressalva honesta sobre o canal, quando a API não o confirma. */
  caution?: string;
};

function comparable(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "").toLowerCase();
}

/** Só aceita http(s): os URLs vêm de dados recolhidos e acabam em `href`. */
function safeUrl(url: string | null | undefined): string | null {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

/** Ações de contacto que os dados deste serviço realmente permitem, por utilidade. */
export function contactActions(service: ServiceDetail): ContactAction[] {
  const { contacts, availability, provider, verification } = service;
  const { criteria } = verification;
  const actions: ContactAction[] = [];
  const seen = new Set<string>();

  const addLink = (kind: ContactKind, label: string, raw: string | null | undefined) => {
    const url = safeUrl(raw);
    if (!url || seen.has(comparable(url))) return;
    seen.add(comparable(url));
    actions.push({
      kind,
      label,
      detail: comparable(url),
      href: url,
      external: true,
      caution: criteria.website_verified ? undefined : "Endereço por confirmar",
    });
  };

  if (contacts.phone) {
    actions.push({
      kind: "phone",
      label: "Ligar",
      detail: formatPhone(contacts.phone),
      href: `tel:${contacts.phone}`,
      external: false,
      caution: criteria.phone_verified ? undefined : "Número por confirmar",
    });
    // Em Angola os móveis começam por 9; linhas fixas (2…) não têm WhatsApp.
    if (/^\+2449\d{8}$/.test(contacts.phone)) {
      actions.push({
        kind: "whatsapp",
        label: "WhatsApp",
        detail: formatPhone(contacts.phone),
        href: `https://wa.me/${contacts.phone.slice(1)}`,
        external: true,
        caution: "É um número móvel; não confirmámos se usa WhatsApp",
      });
    }
  }

  if (availability.online_available) {
    const label = availability.online_mode === "scheduling" ? "Agendar online" : "Abrir portal";
    availability.online_urls.forEach((url) => addLink("portal", label, url));
  }

  if (contacts.email) {
    actions.push({
      kind: "email",
      label: "Enviar email",
      detail: contacts.email,
      href: `mailto:${contacts.email}`,
      external: false,
      caution: criteria.email_verified ? undefined : "Endereço por confirmar",
    });
  }

  addLink("support", "Página de apoio", contacts.support_url);
  addLink("website", "Visitar website", provider.website);
  return actions;
}

export type MapLink = { href: string; exact: boolean; note: string | null };

export function mapLink({ coordinates }: ServiceDetail["location"]): MapLink | null {
  if (!coordinates) return null;
  const point = `${coordinates.latitude},${coordinates.longitude}`;
  const exact = coordinates.verified && coordinates.precision === "exact";
  return {
    exact,
    note: coordinates.note,
    href: exact
      ? `https://www.google.com/maps/dir/?api=1&destination=${point}`
      : `https://www.google.com/maps/search/?api=1&query=${point}`,
  };
}
