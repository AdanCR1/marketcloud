import type { APIContext } from 'astro';

export const noStore = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

export function jsonError(error: string, status = 400) {
  return new Response(JSON.stringify({ success: false, error }), { status, headers: noStore });
}

export function protectMutation(request: Request): Response | null {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return jsonError('Origen inválido', 403);
  if (request.headers.get('sec-fetch-site') === 'cross-site') return jsonError('Origen inválido', 403);
  return null;
}

export function actor(ctx: APIContext) {
  const s = ctx.locals.session;
  if (!ctx.locals.token || !s || !['B2B', 'B2C'].includes(s.role)) return null;
  return s;
}
