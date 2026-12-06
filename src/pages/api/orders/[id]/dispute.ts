import type { APIRoute } from 'astro';
import { apiError, isUuid, proxyCommerce, readJson, rejectCrossOrigin } from '../../../../lib/server/commerce-proxy';

export const prerender = false;

/** Comprador abre una disputa sobre el pedido (MS2 POST /api/orders/:id/dispute) */
export const POST: APIRoute = async (ctx) => {
  const csrf = rejectCrossOrigin(ctx.request);
  if (csrf) return csrf;
  if (!ctx.locals.session || !ctx.locals.token) return apiError('Sesión requerida', 401);
  if (!['B2C', 'B2B'].includes(ctx.locals.session.role)) return apiError('Rol no autorizado', 403);

  const orderId = ctx.params.id;
  if (!isUuid(orderId)) return apiError('ID de pedido inválido', 400);

  const body = await readJson(ctx.request);
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  if (reason.length < 10 || reason.length > 2000) {
    return apiError('Describe el problema entre 10 y 2000 caracteres', 400);
  }

  return proxyCommerce(ctx, 'MS2', `/api/orders/${orderId}/dispute`, {
    method: 'POST',
    body: { reason },
  });
};
