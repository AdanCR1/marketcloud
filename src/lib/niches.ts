import type { IconType } from "react-icons";
import { FiCpu } from "react-icons/fi";

export interface MegaMenuLink {
  label: string;
  href: string;
  description?: string;
}

export interface MegaMenuColumn {
  title: string;
  links: MegaMenuLink[];
}

export interface NicheConfig {
  slug: string;
  label: string;
  theme: string;
  icon: IconType;
  emoji: string;
  tagline: string;
  description: string;
  gradient: string;
  active: boolean;
  megaMenu?: MegaMenuColumn[];
}

export const NICHES: Record<string, NicheConfig> = {
  tecnologia: {
    slug: "tecnologia",
    label: "Tecnología",
    theme: "theme-tecnologia",
    icon: FiCpu,
    emoji: "💻",
    tagline: "Innovación al alcance",
    description:
      "Tiendas de electrónica, gadgets y componentes verificadas en Sucre con compra protegida Escrow.",
    gradient: "from-cyan-900/50 via-blue-900/50 to-indigo-950/50",
    active: true,
    megaMenu: [
      {
        title: "Dispositivos",
        links: [
          { label: "Celulares", href: "/buscar?q=celulares" },
          { label: "Computadoras", href: "/buscar?q=computadoras" },
          { label: "Tablets", href: "/buscar?q=tablets" },
        ],
      },
      {
        title: "Accesorios",
        links: [
          { label: "Audio", href: "/buscar?q=audifonos" },
          { label: "Periféricos", href: "/buscar?q=perifericos" },
          { label: "Accesorios", href: "/buscar?q=accesorios" },
        ],
      },
    ],
  },
};

export type NicheKey = keyof typeof NICHES;
export type NicheConfigType = NicheConfig;

export function getNicheConfig(slug: string | undefined): NicheConfig | undefined {
  if (!slug) return undefined;
  return NICHES[slug as NicheKey];
}

export function getValidNicheSlugs(): string[] {
  return Object.keys(NICHES);
}

export function getActiveNiches(): NicheConfig[] {
  return Object.values(NICHES).filter((n) => n.active);
}
