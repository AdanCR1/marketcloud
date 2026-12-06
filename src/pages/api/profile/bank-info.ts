import type { APIRoute } from 'astro';
import { actor, jsonError, noStore, protectMutation } from '../../../lib/server/profile-api';
import { serviceUrl } from '../../../lib/server/service-url';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  if (!actor(ctx)) return jsonError('Sesión requerida', 401);

  let base: string;
  try {
    base = serviceUrl('MS1', ctx.url);
  } catch {
    return jsonError('Servicio de cuentas no configurado', 503);
  }

  try {
    const upstream = await fetch(`${base}/api/account/bank-info`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${ctx.locals.token}`,
        Accept: 'application/json',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json().catch(() => null);
    if (!data || typeof data !== 'object') return jsonError('Respuesta inválida de MS1', 502);
    return new Response(JSON.stringify(data), { status: upstream.status, headers: noStore });
  } catch {
    return jsonError('MS1 no disponible', 503);
  }
};

export const PUT: APIRoute = async (ctx) => {
  const csrf = protectMutation(ctx.request);
  if (csrf) return csrf;
  if (!actor(ctx)) return jsonError('Sesión requerida', 401);

  const input = await ctx.request.json().catch(() => null);
  if (!input || typeof input !== 'object') return jsonError('Datos inválidos', 400);

  const password = typeof input.password === 'string' ? input.password : '';
  const bank_name = typeof input.bank_name === 'string' ? input.bank_name.trim() : '';
  const account_number = typeof input.account_number === 'string' ? input.account_number.trim() : '';
  const account_holder = typeof input.account_holder === 'string' ? input.account_holder.trim() : '';
  const document_id = typeof input.document_id === 'string' ? input.document_id.trim() : '';
  const account_type = input.account_type === 'CORRIENTE' ? 'CORRIENTE' : input.account_type === 'AHORRO' ? 'AHORRO' : '';

  if (!password) return jsonError('Ingresa tu contraseña actual para guardar', 400);
  if (bank_name.length < 2 || bank_name.length > 100) return jsonError('Ingresa el nombre del banco', 400);
  if (account_number.length < 4 || account_number.length > 50) return jsonError('Número de cuenta inválido', 400);
  if (account_holder.length < 3 || account_holder.length > 120) return jsonError('Nombre del titular inválido', 400);
  if (document_id.length < 4 || document_id.length > 40) return jsonError('CI o NIT inválido', 400);
  if (!account_type) return jsonError('Tipo de cuenta inválido (AHORRO o CORRIENTE)', 400);

  let base: string;
  try {
    base = serviceUrl('MS1', ctx.url);
  } catch {
    return jsonError('Servicio de cuentas no configurado', 503);
  }

  try {
    const upstream = await fetch(`${base}/api/account/bank-info`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${ctx.locals.token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        password,
        bank_name,
        account_number,
        account_holder,
        document_id,
        account_type,
      }),
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
    });
    const data = await upstream.json().catch(() => null);
    if (!data || typeof data !== 'object') return jsonError('Respuesta inválida de MS1', 502);
    return new Response(JSON.stringify(data), { status: upstream.status, headers: noStore });
  } catch {
    return jsonError('MS1 no disponible', 503);
  }
};
