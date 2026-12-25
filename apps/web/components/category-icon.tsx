import {
  BriefcaseBusiness,
  Car,
  FolderOpen,
  GraduationCap,
  HeartPulse,
  House,
  IdCard,
  Landmark,
  Plane,
  type LucideIcon,
} from "lucide-react";
import { slugify } from "@/lib/text";

const ICONS: Record<string, LucideIcon> = {
  "identificacao-e-registo-civil": IdCard,
  "financas-e-banca": Landmark,
  saude: HeartPulse,
  educacao: GraduationCap,
  "transportes-e-transito": Car,
  "habitacao-e-propriedade": House,
  "trabalho-e-emprego": BriefcaseBusiness,
  "migracao-e-fronteiras": Plane,
};

/** Uma categoria nova na API recebe um ícone neutro em vez de falhar. */
export function CategoryIcon({ name, className = "size-5" }: { name: string; className?: string }) {
  const Icon = ICONS[slugify(name)] ?? FolderOpen;
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}
