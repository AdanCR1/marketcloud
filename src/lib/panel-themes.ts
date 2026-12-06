import type { IconType } from "react-icons";
import {
  FiCpu,
  FiDollarSign,
  FiEye,
  FiPackage,
  FiStar,
  FiTrendingUp,
  FiActivity,
  FiUsers,
  FiMessageSquare,
  FiHeart,
  FiMapPin,
  FiImage,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiX,
  FiCheck,
  FiArrowLeft,
  FiArrowRight,
  FiUploadCloud,
  FiSettings,
  FiLogOut,
  FiExternalLink,
  FiMenu,
  FiBarChart2,
  FiUser,
} from "react-icons/fi";

export interface PanelThemeConfig {
  niche: string;
  label: string;
  icon: IconType;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  surfaceColor: string;
  fontDisplay: string;
  roleGreeting: string;
  productCreationTitle: string;
  illustrationLabel: string;
  dashboardBgImage: string;
  icons: typeof baseIcons;
}

const baseIcons = {
  dashboard: FiBarChart2,
  products: FiPackage,
  settings: FiSettings,
  sales: FiDollarSign,
  visits: FiEye,
  rating: FiStar,
  activity: FiActivity,
  add: FiPlus,
  edit: FiEdit2,
  delete: FiTrash2,
  close: FiX,
  check: FiCheck,
  back: FiArrowLeft,
  next: FiArrowRight,
  upload: FiUploadCloud,
  image: FiImage,
  location: FiMapPin,
  logout: FiLogOut,
  external: FiExternalLink,
  menu: FiMenu,
  user: FiUser,
  users: FiUsers,
  comments: FiMessageSquare,
  heart: FiHeart,
  trend: FiTrendingUp,
  eye: FiEye,
};

export const PANEL_THEMES: Record<string, PanelThemeConfig> = {
  tecnologia: {
    niche: "tecnologia",
    label: "Tecnología",
    icon: FiCpu,
    primaryColor: "#0ca678",
    accentColor: "#22b8cf",
    bgColor: "#050d0b",
    surfaceColor: "#0c1d18",
    fontDisplay: "'Space Grotesk', sans-serif",
    roleGreeting: "Socio tecnológico",
    productCreationTitle: "Nuevo producto tecnológico",
    illustrationLabel: "Circuitos, componentes e innovación digital en Sucre",
    dashboardBgImage: "/img/bg-tech.avif",
    icons: baseIcons,
  },
};

export function getPanelTheme(_niche?: string): PanelThemeConfig {
  return PANEL_THEMES.tecnologia;
}
