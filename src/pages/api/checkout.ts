import type { APIRoute } from 'astro';
import { apiError, isUuid, proxyCommerce, readJson, rejectCrossOrigin } from '../../lib/server/commerce-proxy';

export const prerender = false;

/** Crea un pedido en MS2 delegando precios y reserva de stock al backend */
export const POST: APIRoute = async (ctx) => {
  const csrf = rejectCrossOrigin(ctx.request);
  if (csrf) return csrf;
  if (!ctx.locals.session || !ctx.locals.token) return apiError('Sesión requerida', 401);
  if (!['B2C', 'B2B'].includes(ctx.locals.session.role)) {
    return apiError('Debes iniciar sesión como comprador', 403);
  }

  const body = await readJson(ctx.request);
  if (!body || !isUuid(body.store_id) || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
    return apiError('Pedido inválido', 400);
  }

  const items: { product_id: string; quantity: number }[] = [];
  for (const it of body.items) {
    if (!it || typeof it !== 'object') return apiError('Artículo inválido', 400);
    const item = it as Record<string, unknown>;
    if (!isUuid(item.product_id) || !Number.isInteger(item.quantity) || (item.quantity as number) < 1 || (item.quantity as number) > 100) {
      return apiError('Producto o cantidad inválidos', 400);
    }
    items.push({
      product_id: item.product_id,
      quantity: item.quantity as number,
    });
  }

  const key = ctx.request.headers.get('Idempotency-Key') || '';
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(key)) return apiError('Idempotency-Key inválida', 400);

  const shippingAddress =
    typeof body.shipping_address === 'string' && body.shipping_address.trim()
      ? body.shipping_address.trim().slice(0, 500)
      : undefined;

  const notes =
    typeof body.notes === 'string' && body.notes.trim()
      ? body.notes.trim().slice(0, 500)
      : undefined;

  return proxyCommerce(ctx, 'MS2', '/api/orders', {
    method: 'POST',
    idempotencyKey: key,
    body: {
      store_id: body.store_id,
      items,
      ...(shippingAddress ? { shipping_address: shippingAddress } : {}),
      ...(notes ? { notes } : {}),
    },
  });
};
