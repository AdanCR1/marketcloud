import { useEffect, useState } from 'react';
import {
  cancelOrder,
  confirmOrderReceipt,
  getPurchase,
  listPurchases,
  openOrderDispute,
} from '../../lib/commerce/client';
import { formatBOB, type PurchaseOrder } from '../../lib/types/commerce';
import { PaymentQR } from './PaymentQR';
import { OrderChat } from './OrderChat';
import {
  FiShoppingBag,
  FiClock,
  FiCheckCircle,
  FiAlertTriangle,
  FiPackage,
  FiMapPin,
  FiRefreshCw,
  FiChevronRight,
  FiXCircle,
  FiShield,
  FiTruck,
} from 'react-icons/fi';

export function MyOrders() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState<PurchaseOrder | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [disputeOpenId, setDisputeOpenId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  async function refresh() {
    setLoading(true);
    try {
      setError('');
      setOrders(await listPurchases());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al obtener tus pedidos');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleCancelOrder(orderId: string) {
    if (cancellingId) return;
    setCancellingId(orderId);
    setError('');
    try {
      await cancelOrder(orderId);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cancelar el pedido');
    } finally {
      setCancellingId(null);
    }
  }

  async function handleConfirmReceipt(orderId: string) {
    if (actionBusyId) return;
    setActionBusyId(orderId);
    setError('');
    try {
      await confirmOrderReceipt(orderId);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo confirmar la recepción');
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleOpenDispute(orderId: string) {
    if (actionBusyId) return;
    const trimmed = disputeReason.trim();
    if (trimmed.length < 10 || trimmed.length > 2000) {
      setError('Describe el inconveniente entre 10 y 2000 caracteres.');
      return;
    }
    setActionBusyId(orderId);
    setError('');
    try {
      await openOrderDispute(orderId, trimmed);
      setDisputeOpenId(null);
      setDisputeReason('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar la disputa');
    } finally {
      setActionBusyId(null);
    }
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case 'PENDING_PAYMENT':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-50 border border-amber-200 text-amber-800 inline-flex items-center gap-1">
            <FiClock className="w-3 h-3" /> Pendiente de pago
          </span>
        );
      case 'PAID':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-sky-50 border border-sky-200 text-sky-800 inline-flex items-center gap-1">
            <FiCheckCircle className="w-3 h-3" /> Pagado
          </span>
        );
      case 'SHIPPED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 border border-indigo-200 text-indigo-800 inline-flex items-center gap-1">
            <FiTruck className="w-3 h-3" /> Enviado
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 border border-emerald-200 text-emerald-800 inline-flex items-center gap-1">
            <FiCheckCircle className="w-3 h-3" /> Completado
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-red-50 border border-red-200 text-red-700 inline-flex items-center gap-1">
            <FiAlertTriangle className="w-3 h-3" /> Cancelado
          </span>
        );
      case 'DISPUTED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-orange-50 border border-orange-200 text-orange-800 inline-flex items-center gap-1">
            <FiAlertTriangle className="w-3 h-3" /> En disputa
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-100 border border-slate-200 text-slate-600">
            Vencido
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-100 border border-slate-200 text-slate-700">
            {status}
          </span>
        );
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 text-slate-900 space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <FiShoppingBag className="w-7 h-7 text-[#0284c7]" /> Mis Pedidos y Reservas
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Historial de compras, confirmación de recepción y protección Escrow.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-300 text-slate-700 hover:text-[#0284c7] active:scale-95 transition-all text-xs font-semibold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto shadow-2xs"
        >
          <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-2xl skeleton-shimmer border border-slate-200" />
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2"
        >
          <FiAlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-12 text-center space-y-3 shadow-xs">
          <FiPackage className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">No tienes compras registradas</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Explora las tiendas de tecnología en MarketCloud para realizar tu primer pedido.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {orders.map((o) => {
          const isPendingPayment = o.status === 'PENDING_PAYMENT';
          const isAwaitingPayment =
            isPendingPayment && (!o.reservation_expires_at || Date.parse(o.reservation_expires_at) > Date.now());
          const canConfirm = o.status === 'SHIPPED' || o.status === 'PAID';
          const canDispute = o.status === 'SHIPPED' || o.status === 'PAID';
          const isVoided = o.status === 'CANCELLED' || o.status === 'EXPIRED';

          return (
            <article
              key={o.id}
              className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-sm p-5 sm:p-6 space-y-4 shadow-sm hover:border-sky-300/80 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    Pedido #{o.id.slice(0, 8).toUpperCase()}
                  </span>
                  {getStatusBadge(o.status)}
                </div>
                <span className="text-xs text-slate-500">
                  {new Date(o.created_at).toLocaleString('es-BO', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>

              <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-2">
                {o.order_items?.map((item, i) => (
                  <div
                    key={item.id || i}
                    className="flex justify-between items-center gap-2 text-xs py-1 border-b border-slate-200/70 last:border-0"
                  >
                    <span className="text-slate-800 font-medium">
                      <strong className="text-[#0284c7] mr-1.5">{item.quantity}x</strong>
                      {item.name_snapshot || item.product_name || item.name || `Producto ${item.product_id}`}
                    </span>
                    <span className="text-slate-700 font-semibold shrink-0">
                      {formatBOB(item.subtotal ?? Number(item.unit_price) * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {o.shipping_address && (
                <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 px-3.5 py-2.5 text-xs text-sky-900 flex items-center gap-2">
                  <FiMapPin className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                  <span>{o.shipping_address}</span>
                </div>
              )}

              <OrderChat
                orderId={o.id}
                peerRole="B2B"
                peerName={o.store_name ?? 'Tienda'}
                peerLogoUrl={o.store_logo_url ?? null}
              />

              {(canConfirm || canDispute || o.status === 'DISPUTED') && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3 text-xs">
                  {o.status === 'DISPUTED' && (
                    <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 font-medium flex items-center gap-2">
                      <FiShield className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>En disputa · fondos retenidos en Escrow hasta el veredicto del administrador.</span>
                    </p>
                  )}

                  {(canConfirm || canDispute) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {canConfirm && (
                        <button
                          type="button"
                          disabled={actionBusyId === o.id}
                          onClick={() => void handleConfirmReceipt(o.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                        >
                          <FiCheckCircle className="w-3.5 h-3.5" />
                          <span>{actionBusyId === o.id ? 'Confirmando...' : 'Confirmar recepción'}</span>
                        </button>
                      )}

                      {canDispute && (
                        <button
                          type="button"
                          disabled={actionBusyId === o.id}
                          onClick={() => {
                            setDisputeOpenId(disputeOpenId === o.id ? null : o.id);
                            setDisputeReason('');
                          }}
                          className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <FiAlertTriangle className="w-3.5 h-3.5" />
                          <span>Reportar problema / Disputa</span>
                        </button>
                      )}
                    </div>
                  )}

                  {disputeOpenId === o.id && (
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <textarea
                        rows={3}
                        minLength={10}
                        maxLength={2000}
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        placeholder="Describe el inconveniente (mínimo 10 caracteres, puedes adjuntar fotografías en el chat del pedido como evidencia)..."
                        className="w-full rounded-xl bg-white border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0284c7]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={actionBusyId === o.id}
                          onClick={() => void handleOpenDispute(o.id)}
                          className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {actionBusyId === o.id ? 'Enviando...' : 'Congelar fondos y abrir disputa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDisputeOpenId(null)}
                          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 text-xs font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <FiShield className="w-3.5 h-3.5 text-[#0284c7]" /> Custodia Escrow
                  </span>
                  <span className="text-sm font-bold text-slate-900">
                    Total:{' '}
                    <strong className={isVoided ? 'text-slate-400 line-through' : 'text-[#0284c7]'}>
                      {formatBOB(o.total)}
                    </strong>
                  </span>
                </div>

                {isPendingPayment && (
                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      disabled={cancellingId === o.id}
                      onClick={() => void handleCancelOrder(o.id)}
                      className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <FiXCircle className="w-3.5 h-3.5" />
                      <span>{cancellingId === o.id ? 'Cancelando...' : 'Cancelar pedido'}</span>
                    </button>

                    {isAwaitingPayment && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            setPaying(await getPurchase(o.id));
                          } catch (e) {
                            setError(e instanceof Error ? e.message : 'Error al cargar pago');
                          }
                        }}
                        className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0ea5e9] text-white text-xs font-bold shadow-md shadow-sky-500/20 hover:brightness-105 active:scale-95 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Pagar con QR</span>
                        <FiChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {paying && (
        <PaymentQR
          order={paying}
          onClose={() => {
            setPaying(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}
