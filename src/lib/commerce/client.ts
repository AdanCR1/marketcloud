import type { ApiResponse, GeneratedPaymentQR, PurchaseOrder } from '../types/commerce';

export class CommerceError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function commerceFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: init?.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(35000)])
        : AbortSignal.timeout(35000),
      headers: { ...{ Accept: 'application/json' }, ...init?.headers },
    });
  } catch {
    throw new CommerceError('Sin conexión. Consulta tus pedidos antes de reintentar.', 0);
  }
  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || !json?.success || json.data === undefined) {
    const err = json?.error;
    throw new CommerceError(
      typeof err === 'string' ? err : err?.message || `Error HTTP ${res.status}`,
      res.status
    );
  }
  return json.data;
}

export function createOrder(
  payload: {
    store_id: string;
    items: Array<{ product_id: string; quantity: number }>;
    customer_name?: string;
    shipping_address?: string;
    notes?: string;
  },
  idempotencyKey: string
) {
  return commerceFetch<PurchaseOrder>('/api/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  });
}

export async function createOrderQR(orderId: string, idempotencyKey: string) {
  return commerceFetch<GeneratedPaymentQR>('/api/payments/qr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_id: orderId, idempotency_key: idempotencyKey }),
  });
}

export const getPurchase = (id: string, signal?: AbortSignal) =>
  commerceFetch<PurchaseOrder>(`/api/orders/${encodeURIComponent(id)}`, { signal });

export const listPurchases = () => commerceFetch<PurchaseOrder[]>('/api/orders?scope=purchases');

export const listSales = () => commerceFetch<PurchaseOrder[]>('/api/orders?scope=sales');

export const cancelOrder = (id: string) =>
  commerceFetch<PurchaseOrder>(`/api/orders/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'CANCELLED' }),
  });

export const markOrderShipped = (id: string) =>
  commerceFetch<PurchaseOrder>(`/api/orders/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'SHIPPED' }),
  });

export const confirmOrderReceipt = (id: string) =>
  commerceFetch<PurchaseOrder>(`/api/orders/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });

export const openOrderDispute = (id: string, reason: string) =>
  commerceFetch<unknown>(`/api/orders/${encodeURIComponent(id)}/dispute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
