// ─── Capa de servicios con fault tolerance ───
// Cada función devuelve {data, error} — nunca lanza excepciones.

export const TECHNOLOGY = "tecnologia";
export const normalizeSearch = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

import { MS1_URL, MS2_URL } from "../constants";
import type {
  B2BStore,
  ProductWithMedia,
  ServiceResult,
  RegisterB2BPayload,
  RegisterB2CPayload,
  RegisterResponse,
  LoginPayload,
  AuthSession,
  CreateProductPayload,
} from "./types";

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
  detalle?: string;
}

interface FetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  timeout?: number;
  token?: string;
}

async function safeFetch<T>(url: string, options: FetchOptions = {}): Promise<ServiceResult<T>> {
  const { method = "GET", body, timeout = 8000, token } = options;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const headers: Record<string, string> = {};
    if (body) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const response = await fetch(url, {
      method,
      cache: "no-store",
      signal: controller.signal,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    clearTimeout(timeoutId);

    const envelope: ApiEnvelope<T> = await response
      .json()
      .catch(() => ({} as ApiEnvelope<T>));

    if (!response.ok || !envelope.success) {
      const message = envelope.detalle
        ? `${envelope.error ?? "Error"}: ${envelope.detalle}`
        : (envelope.error ?? `HTTP ${response.status}: ${response.statusText}`);
      if (response.status === 404) return { data: null, error: message, status: 404 };
      throw new Error(message);
    }

    return { data: envelope.data ?? null, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error de red desconocido";
    console.warn(`[MARKETCLOUD] Fetch fallido → ${url}: ${message}`);
    return { data: null, error: message };
  }
}

async function safeUpload<T>(
  url: string,
  formData: FormData,
  token?: string,
  timeout = 30000
): Promise<ServiceResult<T>> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers,
      body: formData,
    });
    clearTimeout(timeoutId);

    const envelope: ApiEnvelope<T> = await response
      .json()
      .catch(() => ({} as ApiEnvelope<T>));

    if (!response.ok || !envelope.success) {
      throw new Error(
        envelope.error ?? `HTTP ${response.status}: ${response.statusText}`
      );
    }

    return { data: envelope.data ?? null, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error de red desconocido";
    console.warn(`[MARKETCLOUD] Upload fallido → ${url}: ${message}`);
    return { data: null, error: message };
  }
}

// ─── MS1: Tiendas ───

export const StoreService = {
  getStores: async (): Promise<ServiceResult<B2BStore[]>> => {
    return safeFetch<B2BStore[]>(`${MS1_URL}/api/stores`);
  },

  getStoreById: async (storeId: string): Promise<ServiceResult<B2BStore>> => {
    return safeFetch<B2BStore>(`${MS1_URL}/api/stores/${storeId}`);
  },
};

// ─── MS2: Catálogo e Inventario ───

export interface AttachMediaItem {
  url: string;
  media_type: "image";
  order: number;
  variant_tag?: string;
  angle_tag?: string;
}

export const InventoryService = {
  getProductsByStore: async (storeId: string): Promise<ServiceResult<ProductWithMedia[]>> => {
    return safeFetch<ProductWithMedia[]>(
      `${MS2_URL}/api/catalog/public/store/${storeId}/products`
    );
  },

  createProduct: async (
    payload: CreateProductPayload,
    token?: string
  ): Promise<ServiceResult<ProductWithMedia>> => {
    return safeFetch<ProductWithMedia>(
      `/api/panel/products`,
      {
        method: "POST",
        body: payload,
        token,
      }
    );
  },

  updateProduct: async (
    _storeId: string,
    productId: string,
    payload: Partial<CreateProductPayload>,
    token?: string
  ): Promise<ServiceResult<ProductWithMedia>> => {
    return safeFetch<ProductWithMedia>(
      `/api/panel/products/${productId}`,
      { method: "PUT", body: payload, token }
    );
  },

  deleteProduct: async (
    _storeId: string,
    productId: string,
    token?: string
  ): Promise<ServiceResult<{ deleted: boolean }>> => {
    return safeFetch<{ deleted: boolean }>(
      `/api/panel/products/${productId}`,
      { method: "DELETE", token }
    );
  },

  attachProductMedia: async (
    productId: string,
    media: AttachMediaItem[],
    token?: string
  ): Promise<ServiceResult<unknown[]>> => {
    return safeFetch<unknown[]>(
      `/api/panel/products/${productId}/media`,
      { method: "POST", body: media, token }
    );
  },
};

// ─── MS3: Media ───

export interface UploadedMedia {
  relative_url: string;
  media_type: "image";
}

export const MediaService = {
  /**
   * Sube una imagen de producto a MS3 (R2) a través del BFF del panel.
   * Acepta cualquier formato estándar (JPG, PNG, WebP, AVIF, GIF, HEIC, máx 10 MB).
   */
  uploadProductFile: async (
    file: File,
    token?: string
  ): Promise<ServiceResult<UploadedMedia>> => {
    const formData = new FormData();
    formData.append("file", file);

    return safeUpload<UploadedMedia>(
      "/api/panel/product-media",
      formData,
      token
    );
  },
};

// ─── MS1: Autenticación ───

export const AuthService = {
  registerB2B: (payload: RegisterB2BPayload): Promise<ServiceResult<RegisterResponse>> =>
    safeFetch<RegisterResponse>(`${MS1_URL}/api/auth/register/b2b`, {
      method: "POST",
      body: payload,
    }),

  registerB2C: (payload: RegisterB2CPayload): Promise<ServiceResult<RegisterResponse>> =>
    safeFetch<RegisterResponse>(`${MS1_URL}/api/auth/register/b2c`, {
      method: "POST",
      body: payload,
    }),

  login: (payload: LoginPayload): Promise<ServiceResult<AuthSession>> =>
    safeFetch<AuthSession>(`${MS1_URL}/api/auth/login`, {
      method: "POST",
      body: payload,
    }),
};
