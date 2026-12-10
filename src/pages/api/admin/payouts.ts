import type { APIRoute } from 'astro';
import { apiError, isUuid, proxyCommerce, readJson, rejectCrossOrigin } from '../../../lib/server/commerce-proxy';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  if (!ctx.locals.session || !ctx.locals.token || ctx.locals.session.role !== 'ADMIN') {
    return apiError('No encontrado', 404);
  }
  const qs = ctx.url.search || '';
  return proxyCommerce(ctx, 'MS6', `/api/admin/payouts${qs}`);
};

export const POST: APIRoute = async (ctx) => {
  const csrf = rejectCrossOrigin(ctx.request);
  if (csrf) return csrf;
  if (!ctx.locals.session || !ctx.locals.token || ctx.locals.session.role !== 'ADMIN') {
    return apiError('No encontrado', 404);
  }

  const body = await readJson(ctx.request);
  if (!body || !isUuid(body.payout_id)) return apiError('ID de desembolso inválido', 400);

  const reference =
    typeof body.bank_reference === 'string' ? body.bank_reference.trim() : '';
  if (reference.length < 3 || reference.length > 120) {
    return apiError('Ingresa el número de comprobante bancario (mínimo 3 caracteres).', 400);
  }

  const notes =
    typeof body.notes === 'string' && body.notes.trim().length > 0
      ? body.notes.trim().slice(0, 300)
      : undefined;

  return proxyCommerce(ctx, 'MS6', `/api/admin/payouts/${body.payout_id}/complete`, {
    method: 'POST',
    body: {
      bank_reference: reference,
      transfer_reference: reference,
      voucher_id: reference,
      notes,
    },
  });
};