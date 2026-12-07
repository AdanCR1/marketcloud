import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { commerceFetch, createOrderQR } from "../../lib/commerce/client";
import type { GeneratedPaymentQR, PurchaseOrder } from "../../lib/types/commerce";
import { formatBOB } from "../../lib/types/commerce";
import {
  FiX,
  FiCreditCard,
  FiClock,
  FiLock,
  FiCheckCircle,
  FiAlertTriangle,
} from "react-icons/fi";

type Props = {
  order: PurchaseOrder;
  onClose: () => void;
  onPaid?: () => void;
};

export function PaymentQR({ order, onClose, onPaid }: Props) {
  const [qr, setQr] = useState<GeneratedPaymentQR | null>(null);
  const [status, setStatus] = useState(order.payment_status);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [synced, setSynced] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const key = `marketcloud:qr:${order.id}`;
    try {
      const cached = sessionStorage.getItem(key);
      if (cached) {
        const parsed = JSON.parse(cached) as Partial<GeneratedPaymentQR>;
        if (
          typeof parsed.qr_image_base64 === "string" &&
          parsed.qr_image_base64.length > 50 &&
          typeof parsed.expires_at === "string" &&
          new Date(parsed.expires_at).getTime() > Date.now()
        ) {
          setQr(parsed as GeneratedPaymentQR);
          return;
        }
        sessionStorage.removeItem(key);
      }
    } catch {
      sessionStorage.removeItem(key);
    }
    void generate();
  }, [order.id]);

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const payment = await createOrderQR(order.id, `mc-payment-${order.id}`);
      if (!payment.qr_image_base64 || payment.qr_image_base64.length < 50) {
        throw new Error("El servidor no devolvió la imagen del QR Simple.");
      }
      setNow(Date.now());
      setQr(payment);
      sessionStorage.setItem(`marketcloud:qr:${order.id}`, JSON.stringify(payment));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar QR");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!qr) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [qr?.expires_at]);

  useEffect(() => {
    if (!qr?.payment_id || status === "PAID") return;
    let mounted = true;
    let polling = false;
    const controller = new AbortController();

    async function poll() {
      if (document.hidden || polling) return;
      polling = true;
      try {
        const next = await commerceFetch<{ status: string }>(
          `/api/payments/status/${encodeURIComponent(qr.payment_id)}`,
          { signal: controller.signal }
        );
        if (!mounted) return;
        setSynced(true);
        setStatus(next.status);
        if (next.status === "PAID") {
          sessionStorage.removeItem(`marketcloud:qr:${order.id}`);
          onPaid?.();
        }
      } catch {
        if (mounted) setSynced(false);
      } finally {
        polling = false;
      }
    }

    void poll();
    const timer = window.setInterval(poll, 5000);
    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [qr?.payment_id, order.id, status]);

  useEffect(() => {
    const prevBody = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevBody;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const qrImageSrc = qr?.qr_image_base64
    ? qr.qr_image_base64.startsWith("data:")
      ? qr.qr_image_base64
      : `data:image/png;base64,${qr.qr_image_base64}`
    : "";
  const remaining = qr ? Math.max(0, Math.ceil((Date.parse(qr.expires_at) - now) / 1000)) : 0;
  const expired = !!qr && remaining === 0;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pago QR Simple"
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-white text-slate-900 border border-slate-200 rounded-3xl shadow-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto p-6 sm:p-7 space-y-4 text-center"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <FiX className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0284c7] text-[11px] font-bold uppercase tracking-wider">
            <FiCreditCard className="w-3.5 h-3.5" /> Pagar con QR Simple
          </span>
          <p className="text-xs text-slate-500 pt-1">
            Pedido #{order.id.slice(0, 8)} · Protección Escrow
          </p>
          <p className="text-3xl font-extrabold text-slate-950 tracking-tight">
            {formatBOB(qr?.amount ?? order.total)}
          </p>
        </div>

        {status === "PAID" ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center justify-center gap-2">
            <FiCheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Pago confirmado por el BNB. Tu pedido ya está registrado para envío.</span>
          </div>
        ) : (
          <>
            <div className="inline-flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 mx-auto min-h-[240px] min-w-[240px]">
              {qrImageSrc && !expired ? (
                <img
                  src={qrImageSrc}
                  alt="QR Simple BNB para pago de pedido"
                  width={240}
                  height={240}
                  className="w-[240px] h-[240px] max-w-full rounded-xl bg-white p-2 border border-slate-200 shadow-xs object-contain"
                />
              ) : (
                <span className="text-slate-600 text-sm font-medium px-4">
                  {busy ? "Generando QR Simple…" : expired ? "QR vencido" : "Preparando código QR…"}
                </span>
              )}
            </div>

            {qr && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-700">
                <FiClock className="w-3.5 h-3.5 text-[#0284c7]" />
                <span>
                  {expired
                    ? "Código expirado"
                    : `Vence en ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}
                </span>
              </div>
            )}

            <div className="rounded-xl bg-sky-50/80 border border-sky-200/80 p-3 text-xs text-sky-900 flex items-start gap-2 text-left">
              <FiLock className="w-4 h-4 text-[#0284c7] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Escanea este <strong>QR Simple</strong> desde tu aplicación bancaria (BNB, Banco Unión, BISA u otro
                banco de Bolivia). Los fondos quedan protegidos bajo custodia Escrow hasta confirmar la entrega.
              </p>
            </div>

            {!synced && (
              <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs flex items-start gap-2 text-left">
                <FiAlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  No se pudo consultar el estado actualizado. Comprueba tus pedidos antes de intentar pagar nuevamente.
                </span>
              </p>
            )}

            {expired && (
              <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-left">
                El QR venció. Verifica el pedido y su reserva en <strong>Mis pedidos</strong>; no se generará otro QR
                automáticamente.
              </p>
            )}

            {error && (
              <p className="text-red-700 text-xs p-3 bg-red-50 border border-red-200 rounded-xl text-left">
                {error}
              </p>
            )}
          </>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl py-2.5 text-xs font-bold transition-colors cursor-pointer"
          >
            {status === "PAID" ? "Cerrar" : "Ocultar QR"}
          </button>
          <a
            href="/mis-pedidos"
            className="text-center bg-[#0284c7] hover:bg-sky-700 text-white rounded-xl py-2.5 text-xs font-bold shadow-xs transition-colors"
          >
            Mis pedidos
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
}