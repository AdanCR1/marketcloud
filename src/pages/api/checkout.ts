import type { APIRoute } from 'astro';
import { apiError, isUuid, proxyCommerce, readJson, rejectCrossOrigin } from '../../lib/server/commerce-proxy';

export const prerender = false;

export const POST: APIRoute = async (ctx) => {
  const csrf = rejectCrossOrigin(ctx.request);
  if (csrf) return csrf;

  const session = ctx.locals.session;
  if (!session || !ctx.locals.token) return apiError('Debes iniciar sesión.', 401);
  if (!['B2C', 'B2B'].includes(session.role)) return apiError('Cuenta no autorizada para comprar.', 403);

  const body = await readJson(ctx.request);
  if (!body || typeof body !== 'object') return apiError('Solicitud inválida.', 400);

  const storeId = typeof body.store_id === 'string' ? body.store_id : '';
  if (!isUuid(storeId)) return apiError('store_id inválido.', 400);

  if (session.role === 'B2B' && session.store_id === storeId) {
    return apiError('No puedes crear pedidos en tu propia tienda.', 403);
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0 || rawItems.length > 50) {
    return apiError('Lista de productos inválida.', 400);
  }

  const items: Array<{ product_id: string; quantity: number }> = [];
  for (const item of rawItems) {
    const productId = typeof (item as any)?.product_id === 'string' ? (item as any).product_id : '';
    const quantity = Number((item as any)?.quantity);
    if (!isUuid(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return apiError('Producto o cantidad inválida.', 400);
    }
    items.push({ product_id: productId, quantity });
  }

  const idempotencyKey = (
    ctx.request.headers.get('Idempotency-Key') ??
    (typeof body.idempotency_key === 'string' ? body.idempotency_key : '')
  ).trim();
  if (idempotencyKey.length < 8 || idempotencyKey.length > 200) {
    return apiError('Clave idempotente inválida.', 400);
  }

  const customerName =
    typeof body.customer_name === 'string' && body.customer_name.trim().length > 0
      ? body.customer_name.trim().slice(0, 120)
      : undefined;

  const shippingAddress =
    typeof body.shipping_address === 'string' && body.shipping_address.trim().length > 0
      ? body.shipping_address.trim().slice(0, 500)
      : undefined;

  const notes =
    typeof body.notes === 'string' && body.notes.trim().length > 0
      ? body.notes.trim().slice(0, 500)
      : undefined;

  return proxyCommerce(ctx, 'MS2', '/api/orders', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: {
      store_id: storeId,
      items,
      idempotency_key: idempotencyKey,
      customer_name: customerName,
      shipping_address: shippingAddress,
      notes,
    },
  });
};