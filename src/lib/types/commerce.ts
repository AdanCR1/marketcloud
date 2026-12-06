/** Contratos MS2/MS6. Los valores monetarios se muestran, nunca se calculan como autoridad en el navegador. */
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'DISPUTED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface PurchaseItem {
  id?: string;
  product_id: string;
  variant_id?: string | null;
  name_snapshot?: string;
  product_name?: string;
  name?: string;
  quantity: number;
  unit_price: number | string;
  subtotal?: number | string;
}

export interface OrderDispute {
  id: string;
  order_id: string;
  customer_id?: string;
  reason: string;
  status: 'OPEN' | 'RESOLVED' | 'REJECTED' | string;
  decision?: 'REFUND_TO_BUYER' | 'RELEASE_TO_SELLER' | null;
  resolution_notes?: string | null;
  created_at: string;
  resolved_at?: string | null;
}

export interface PurchaseOrder {
  id: string;
  store_id: string;
  customer_id: string;
  status: OrderStatus;
  payment_status?: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | string;
  shipping_address?: string | null;
  reservation_expires_at?: string | null;
  total: string | number;
  currency: 'BOB' | string;
  notes?: string | null;
  created_at: string;
  store_name?: string;
  store_logo_url?: string | null;
  customer_name?: string;
  order_items?: PurchaseItem[];
  order_disputes?: OrderDispute[];
}

export interface GeneratedPaymentQR {
  payment_id: string;
  bnb_qr_id?: string;
  qr_token: string;
  qr_image_base64: string;
  amount: string | number;
  currency: 'BOB';
  purpose: 'ORDER_PAYMENT';
  expires_at: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string | { code?: string; message?: string };
  code?: string;
}

export function formatBOB(n: number | string | undefined): string {
  const x = Number(n ?? 0);
  return Number.isFinite(x)
    ? new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' }).format(x)
    : '—';
}
