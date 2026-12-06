// ─── Tipos del dominio alineados con MS1, MS2 y MS3 ───

export type NicheSlug = "tecnologia";

export interface CreateProductPayload {
  store_id: string;
  business_model?: string;
  name: string;
  description?: string;
  price: number;
  stock: number;
  attributes: Record<string, unknown>;
}

/** Tienda B2B registrada (MS1) */
export interface B2BStore {
  profile_id: string;
  store_name: string;
  city?: string | null;
  local_address?: string | null;
  logo_url?: string | null;
  created_at?: string;
}

/** Producto del inventario (MS2) */
export interface Product {
  id: string;
  store_id: string;
  business_model?: string;
  name: string;
  description?: string;
  price: number;
  stock: number;
  attributes: Record<string, unknown>;
  created_at: string;
}

/** Media asociada a un producto (MS2, URLs relativas a R2) */
export interface ProductMedia {
  id: string;
  product_id: string;
  url: string;
  media_type: string;
  variant_tag?: string;
  angle_tag?: string;
  order: number;
}

/** Producto enriquecido con media para renderizado en el front */
export interface ProductWithMedia extends Product {
  media: ProductMedia[];
}

/** Resultado genérico de un service call — patrón de fault tolerance */
export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
  status?: number;
}

// ─── Autenticación y Cuenta Bancaria (MS1) ───

export interface RegisterB2BPayload {
  email: string;
  password: string;
  store_name: string;
  local_address?: string;
  logo_url?: string;
}

export interface RegisterB2CPayload {
  email: string;
  password: string;
  display_name?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

/** Respuesta de un registro exitoso (b2b o b2c) */
export interface RegisterResponse {
  user_id: string;
  email: string;
  message: string;
}

/** Respuesta de login exitoso — lo que devuelve MS1 en `data` */
export interface AuthSession {
  access_token: string;
  user_id: string;
  email: string;
  role: "B2B" | "B2C" | "ADMIN";
  full_name?: string;
}

export interface BankInfo {
  bank_name: string;
  account_number: string;
  account_holder: string;
  document_id: string;
  account_type: "AHORRO" | "CORRIENTE";
  updated_at?: string | null;
}

/** Input del ProductForm: un slot de imagen (orden 0, 1 o 2) */
export interface MediaSlotInput {
  order: number;
  file: File | null;
  existingUrl: string | null;
}
