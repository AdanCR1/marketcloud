import type { APIRoute } from 'astro';
import { jsonError, noStore } from '../../../lib/server/profile-api';
import { serviceUrl } from '../../../lib/server/service-url';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  const session = ctx.locals.session;
  if (!session || !ctx.locals.token) return jsonError('Sesión requerida', 401);

  let base: string;
  try {
    base = serviceUrl('MS1', ctx.url);
  } catch {
    return jsonError('Servicio de identidad no configurado', 503);
  }

  try {
    const upstream = await fetch(`${base}/api/account/me`, {
      headers: { Authorization: `Bearer ${ctx.locals.token}`, Accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const json = await upstream.json().catch(() => null);
    if (!upstream.ok || !json?.success) {
      return jsonError(json?.error || 'No se pudo obtener la identidad', upstream.status);
    }
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          ...json.data,
          store_id: session.store_id ?? null,
        },
      }),
      { status: 200, headers: noStore }
    );
  } catch {
    return jsonError('MS1 no disponible', 503);
  }
};
