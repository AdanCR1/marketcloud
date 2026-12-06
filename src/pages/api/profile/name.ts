import type { APIRoute } from 'astro';
import { jsonError, noStore, protectMutation } from '../../../lib/server/profile-api';
import { serviceUrl } from '../../../lib/server/service-url';

export const prerender = false;

async function forward(ctx: Parameters<APIRoute>[0], method: 'GET' | 'PATCH') {
  if (!ctx.locals.token || !ctx.locals.session) return jsonError('Sesión requerida', 401);

  let base: string;
  try {
    base = serviceUrl('MS1', ctx.url);
  } catch {
    return jsonError('Servicio de identidad no configurado', 503);
  }

  let body: string | undefined;
  if (method === 'PATCH') {
    const csrf = protectMutation(ctx.request);
    if (csrf) return csrf;
    const input = await ctx.request.json().catch(() => null);
    if (
      typeof input?.full_name !== 'string' ||
      input.full_name.trim().length < 3 ||
      input.full_name.trim().length > 120
    ) {
      return jsonError('Nombre inválido', 400);
    }
    body = JSON.stringify({ full_name: input.full_name.trim() });
  }

  try {
    const upstream = await fetch(`${base}/api/account/me`, {
      method,
      headers: {
        Authorization: `Bearer ${ctx.locals.token}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json().catch(() => null);
    if (!data || typeof data !== 'object') return jsonError('Respuesta inválida de MS1', 502);
    return new Response(JSON.stringify(data), { status: upstream.status, headers: noStore });
  } catch {
    return jsonError('MS1 no disponible', 503);
  }
}

export const GET: APIRoute = (ctx) => forward(ctx, 'GET');
export const PATCH: APIRoute = (ctx) => forward(ctx, 'PATCH');
