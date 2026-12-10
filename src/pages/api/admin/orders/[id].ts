import type { APIRoute } from 'astro';
import { apiError, isUuid, proxyCommerce } from '../../../../lib/server/commerce-proxy';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  if (!ctx.locals.session || !ctx.locals.token || ctx.locals.session.role !== 'ADMIN') {
    return apiError('No encontrado', 404);
  }
  if (!isUuid(ctx.params.id)) {
    return apiError('ID de pedido inválido', 400);
  }

  return proxyCommerce(ctx, 'MS2', `/api/admin/disputes/order/${ctx.params.id}`);
};