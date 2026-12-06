// ─── Constantes globales y variables de entorno ───

/** MS1: Auth, Perfiles, Tiendas y Cuenta Bancaria */
export const MS1_URL = (import.meta.env.PUBLIC_MS1_URL || (import.meta.env.DEV ? "http://127.0.0.1:8789" : "")).replace(/\/$/, "");

/** MS2: Catálogo, Inventario, Pedidos y Disputas */
export const MS2_URL = (import.meta.env.PUBLIC_MS2_URL || (import.meta.env.DEV ? "http://127.0.0.1:8791" : "")).replace(/\/$/, "");

/** MS3: Pipeline Multimedia R2 */
export const MS3_URL = (import.meta.env.PUBLIC_MS3_URL || (import.meta.env.DEV ? "http://127.0.0.1:8786" : ""))
  .replace(/\/$/, "")
  .replace(/\/media$/, "");

export const PUBLIC_MS1_URL = MS1_URL;
export const PUBLIC_MS2_URL = MS2_URL;
export const PUBLIC_MS3_URL = MS3_URL;
export const PUBLIC_MS6_URL = (import.meta.env.PUBLIC_MS6_URL || (import.meta.env.DEV ? "http://127.0.0.1:8787" : "")).replace(/\/$/, "");

const _rawR2 = (import.meta.env.PUBLIC_R2_DOMAIN || "").replace(/\/$/, "");

export const R2_DOMAIN = _rawR2
  ? (_rawR2.endsWith("/media") ? _rawR2 : `${_rawR2}/media`)
  : (MS3_URL ? `${MS3_URL}/media` : "");

export const SITE_NAME = "MARKETCLOUD";

export const SITE_DESCRIPTION =
  "Descubre dispositivos electrónicos, componentes y tiendas de tecnología en Sucre, Bolivia.";

export function buildMediaUrl(relativePath: string | null | undefined): string | undefined {
  if (!relativePath) return undefined;
  const trimmed = relativePath.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (trimmed.startsWith("/media/")) {
    return MS3_URL ? `${MS3_URL}${trimmed}` : trimmed;
  }
  if (!R2_DOMAIN) return undefined;
  return `${R2_DOMAIN}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}
