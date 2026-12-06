import type { APIRoute } from 'astro';
import { apiError, isUuid, rejectCrossOrigin } from '../../../lib/server/commerce-proxy';
import { noStore } from '../../../lib/server/profile-api';
import { serviceUrl } from '../../../lib/server/service-url';

export const prerender = false;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/heic',
  'image/heif',
]);

export const POST: APIRoute = async (ctx) => {
  const csrf = rejectCrossOrigin(ctx.request);
  if (csrf) return csrf;

  const session = ctx.locals.session;
  if (!session || !ctx.locals.token) return apiError('Sesión requerida', 401);
  if (!['B2C', 'B2B'].includes(session.role)) {
    return apiError('Solo compradores y comercios pueden adjuntar evidencia', 403);
  }

  const contentType = ctx.request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return apiError('Se requiere multipart/form-data', 415);
  }

  let formData: FormData;
  try {
    formData = await ctx.request.formData();
  } catch {
    return apiError('No se pudo leer el archivo adjunto', 400);
  }

  const orderId = formData.get('order_id');
  if (!isUuid(orderId)) {
    return apiError('order_id inválido', 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return apiError('Debes adjuntar una imagen válida', 400);
  }
  if (file.size > MAX_BYTES) {
    return apiError('La imagen supera el máximo permitido de 10 MB', 413);
  }
  const mime = (file.type || '').toLowerCase();
  if (mime && !mime.startsWith('image/') && !ALLOWED_MIME.has(mime)) {
    return apiError('Formato de archivo no permitido. Sube una imagen estándar.', 415);
  }

  let base: string;
  try {
    base = serviceUrl('MS3', ctx.url);
  } catch {
    return apiError('Servicio multimedia no configurado', 503);
  }

  const forwardForm = new FormData();
  forwardForm.append('file', file, file.name || 'evidencia');
  forwardForm.append('order_id', orderId);

  try {
    const upstream = await fetch(`${base}/upload/chat-evidence`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ctx.locals.token}`,
        Accept: 'application/json',
      },
      body: forwardForm,
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      return apiError('Redirección inesperada desde MS3', 502);
    }

    const result = await upstream.json().catch(() => null);
    if (!result || typeof result !== 'object') {
      return apiError('Respuesta inválida de MS3', 502);
    }

    return new Response(JSON.stringify(result), {
      status: upstream.status,
      headers: noStore,
    });
  } catch {
    return apiError('No se pudo subir la imagen de evidencia a MS3', 503);
  }
};
