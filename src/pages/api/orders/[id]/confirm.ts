import type { APIRoute } from 'astro';
import { apiError, isUuid, proxyCommerce, rejectCrossOrigin } from '../../../../lib/server/commerce-proxy';

export const prerender = false;

/** Comprador confirma recepción del pedido (MS2 POST /api/orders/:id/confirm) */
export const POST: APIRoute = async (ctx) => {
  const csrf = rejectCrossOrigin(ctx.request);
  if (csrf) return csrf;
  if (!ctx.locals.session || !ctx.locals.token) return apiError('Sesión requerida', 401);
  if (!['B2C', 'B2B'].includes(ctx.locals.session.role)) return apiError('Rol no autorizado', 403);

  const orderId = ctx.params.id;
  if (!isUuid(orderId)) return apiError('ID de pedido inválido', 400);

  return proxyCommerce(ctx, 'MS2', `/api/orders/${orderId}/confirm`, {
    method: 'POST',
    body: {},
  });
};
