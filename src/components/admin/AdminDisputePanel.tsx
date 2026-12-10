import { useEffect, useMemo, useState } from 'react';
import {
  FiShield,
  FiRefreshCw,
  FiAlertCircle,
  FiAlertTriangle,
  FiCheckCircle,
  FiRotateCcw,
  FiMessageSquare,
  FiDollarSign,
  FiPackage,
  FiExternalLink,
  FiX,
  FiCopy,
  FiCheck,
  FiCreditCard,
  FiSend,
  FiList,
  FiClock,
  FiEye,
  FiMapPin,
  FiFileText,
  FiUser,
} from 'react-icons/fi';
import { commerceFetch } from '../../lib/commerce/client';
import { formatBOB } from '../../lib/types/commerce';
import { buildMediaUrl } from '../../lib/constants';

type AdminTab = 'disputes' | 'payouts' | 'history';
type HistoryFilter =
  | 'ALL'
  | 'DISPUTE_OPEN'
  | 'DISPUTE_RESOLVED'
  | 'PAYOUT_READY'
  | 'PAYOUT_PENDING_BANK'
  | 'PAYOUT_SETTLED';

type DisputeOrder = {
  id: string;
  total: number | string;
  status: string;
  payment_status?: string;
  customer_name?: string | null;
  shipping_address?: string | null;
  notes?: string | null;
  created_at: string;
  order_items?: {
    id?: string;
    name_snapshot?: string;
    product_name?: string;
    name?: string;
    product_id?: string;
    quantity: number;
    subtotal?: number | string;
    unit_price?: number | string;
  }[];
};

type DisputeRecord = {
  id: string;
  order_id?: string;
  customer_id: string;
  reason: string;
  status: 'OPEN' | 'RESOLVED' | 'REJECTED' | string;
  decision?: 'REFUND_TO_BUYER' | 'RELEASE_TO_SELLER' | null;
  resolution_notes?: string | null;
  created_at: string;
  resolved_at?: string | null;
  orders?: DisputeOrder | null;
  order?: DisputeOrder | null;
};

type BankInfoSnapshot = {
  bank_name?: string | null;
  account_number?: string | null;
  account_holder?: string | null;
  holder_name?: string | null;
  beneficiary_name?: string | null;
  ci?: string | null;
  document_id?: string | null;
  account_type?: string | null;
};

type PayoutRecord = {
  id: string;
  order_id?: string | null;
  beneficiary_user_id?: string | null;
  beneficiary_role?: string | null;
  recipient_role?: string | null;
  recipient_type?: string | null;
  payout_type?: string | null;
  payout_reason?: string | null;
  direction?: string | null;
  type?: string | null;
  reason?: string | null;
  action?: string | null;
  event_type?: string | null;
  amount?: number | string | null;
  amount_bob?: number | string | null;
  status: 'READY_FOR_TRANSFER' | 'PENDING_BANK_INFO' | 'SETTLED' | string;
  bank_name?: string | null;
  account_number?: string | null;
  account_holder?: string | null;
  holder_name?: string | null;
  beneficiary_name?: string | null;
  beneficiary_ci?: string | null;
  ci?: string | null;
  bank_info?: BankInfoSnapshot | null;
  bank_snapshot?: BankInfoSnapshot | null;
  bank_reference?: string | null;
  transfer_reference?: string | null;
  voucher_id?: string | null;
  notes?: string | null;
  trigger_reason?: string | null;
  created_at: string;
  settled_at?: string | null;
  updated_at?: string | null;
};

type ChatMessage = {
  id: string;
  sender_role?: string;
  sender_id?: string;
  body?: string | null;
  attachment_url?: string | null;
  attachment_type?: string | null;
  created_at: string;
};

type UnifiedHistoryItem =
  | { kind: 'dispute'; id: string; sortDate: number; record: DisputeRecord }
  | { kind: 'payout'; id: string; sortDate: number; record: PayoutRecord };

type OrderDetailModalState = {
  orderId: string;
  order: DisputeOrder | null;
  loading: boolean;
  error: string;
};

function extractBankDetails(p: PayoutRecord) {
  const snap = p.bank_info ?? p.bank_snapshot ?? null;
  return {
    bankName: p.bank_name || snap?.bank_name || '',
    accountNumber: p.account_number || snap?.account_number || '',
    holderName:
      p.account_holder ||
      p.holder_name ||
      p.beneficiary_name ||
      snap?.account_holder ||
      snap?.holder_name ||
      snap?.beneficiary_name ||
      '',
    ci: p.beneficiary_ci || p.ci || snap?.ci || snap?.document_id || '',
    accountType: snap?.account_type || '',
  };
}

function getPayoutTypeInfo(p: PayoutRecord, linkedDispute?: DisputeRecord) {
  const candidates = [
    p.payout_type,
    p.direction,
    p.type,
    p.beneficiary_role,
    p.recipient_role,
    p.recipient_type,
    p.reason,
    p.payout_reason,
    p.action,
    p.event_type,
    p.trigger_reason,
  ]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();

  let isRefund =
    candidates.includes('REFUND') ||
    candidates.includes('REEMBOLSO') ||
    candidates.includes('BUYER') ||
    candidates.includes('CUSTOMER') ||
    candidates.includes('B2C');

  if (!isRefund && linkedDispute?.decision === 'REFUND_TO_BUYER') {
    isRefund = true;
  }

  return {
    isRefund,
    label: isRefund ? 'Reembolso a Comprador (B2C)' : 'Liberación a Comercio (B2B)',
    shortRole: isRefund ? 'B2C' : 'B2B',
  };
}

function getPayoutAmount(p: PayoutRecord): number {
  return Number(p.amount ?? p.amount_bob ?? 0);
}

function getPayoutReceipt(p: PayoutRecord): string {
  return p.bank_reference || p.transfer_reference || p.voucher_id || '';
}

function normalizeList<T>(payload: unknown, nestedKey: string): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const nested = (payload as Record<string, unknown>)[nestedKey];
    if (Array.isArray(nested)) return nested as T[];
  }
  return [];
}

export function AdminDisputePanel({ adminEmail }: { adminEmail?: string }) {
  const [activeTab, setActiveTab] = useState<AdminTab>('disputes');
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Disputas
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [chatByOrder, setChatByOrder] = useState<Record<string, ChatMessage[]>>({});
  const [loadingChatOrder, setLoadingChatOrder] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Liberación de fondos (Payouts)
  const [refByPayoutId, setRefByPayoutId] = useState<Record<string, string>>({});
  const [completingPayoutId, setCompletingPayoutId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal de detalles de pedido
  const [orderCache, setOrderCache] = useState<Record<string, DisputeOrder>>({});
  const [orderModal, setOrderModal] = useState<OrderDetailModalState | null>(null);

  // Historial
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('ALL');

  async function loadAll() {
    setLoading(true);
    setError('');
    const [disputesRes, payoutsRes] = await Promise.allSettled([
      commerceFetch<unknown>('/api/admin/disputes'),
      commerceFetch<unknown>('/api/admin/payouts'),
    ]);

    const errs: string[] = [];

    if (disputesRes.status === 'fulfilled') {
      setDisputes(normalizeList<DisputeRecord>(disputesRes.value, 'disputes'));
    } else {
      errs.push(
        disputesRes.reason instanceof Error
          ? `Disputas: ${disputesRes.reason.message}`
          : 'No se pudieron cargar las disputas'
      );
    }

    if (payoutsRes.status === 'fulfilled') {
      setPayouts(normalizeList<PayoutRecord>(payoutsRes.value, 'payouts'));
    } else {
      errs.push(
        payoutsRes.reason instanceof Error
          ? `Desembolsos: ${payoutsRes.reason.message}`
          : 'No se pudieron cargar los desembolsos'
      );
    }

    if (errs.length > 0) setError(errs.join(' · '));
    setLoading(false);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  const disputeByOrderId = useMemo(() => {
    const map: Record<string, DisputeRecord> = {};
    for (const d of disputes) {
      const oid = d.order_id ?? d.orders?.id ?? d.order?.id;
      if (oid) map[oid] = d;
    }
    return map;
  }, [disputes]);

  const openDisputes = useMemo(
    () => disputes.filter((d) => d.status === 'OPEN'),
    [disputes]
  );

  const pendingPayouts = useMemo(
    () => payouts.filter((p) => p.status !== 'SETTLED'),
    [payouts]
  );

  const readyPayoutsCount = useMemo(
    () => payouts.filter((p) => p.status === 'READY_FOR_TRANSFER').length,
    [payouts]
  );

  const unifiedHistory = useMemo<UnifiedHistoryItem[]>(() => {
    const items: UnifiedHistoryItem[] = [
      ...disputes.map((record) => ({
        kind: 'dispute' as const,
        id: `dispute-${record.id}`,
        sortDate: Date.parse(record.resolved_at || record.created_at) || 0,
        record,
      })),
      ...payouts.map((record) => ({
        kind: 'payout' as const,
        id: `payout-${record.id}`,
        sortDate: Date.parse(record.settled_at || record.updated_at || record.created_at) || 0,
        record,
      })),
    ];

    items.sort((a, b) => b.sortDate - a.sortDate);

    return items.filter((item) => {
      switch (historyFilter) {
        case 'DISPUTE_OPEN':
          return item.kind === 'dispute' && item.record.status === 'OPEN';
        case 'DISPUTE_RESOLVED':
          return item.kind === 'dispute' && item.record.status !== 'OPEN';
        case 'PAYOUT_READY':
          return item.kind === 'payout' && item.record.status === 'READY_FOR_TRANSFER';
        case 'PAYOUT_PENDING_BANK':
          return item.kind === 'payout' && item.record.status === 'PENDING_BANK_INFO';
        case 'PAYOUT_SETTLED':
          return item.kind === 'payout' && item.record.status === 'SETTLED';
        default:
          return true;
      }
    });
  }, [disputes, payouts, historyFilter]);

  async function openOrderDetails(orderId?: string | null) {
    if (!orderId) return;

    const cached =
      orderCache[orderId] ??
      disputeByOrderId[orderId]?.orders ??
      disputeByOrderId[orderId]?.order ??
      null;

    if (cached) {
      setOrderModal({ orderId, order: cached, loading: false, error: '' });
      return;
    }

    setOrderModal({ orderId, order: null, loading: true, error: '' });
    try {
      const fetched = await commerceFetch<DisputeOrder>(
        `/api/admin/orders/${encodeURIComponent(orderId)}`
      );
      setOrderCache((prev) => ({ ...prev, [orderId]: fetched }));
      setOrderModal({ orderId, order: fetched, loading: false, error: '' });
    } catch (e) {
      setOrderModal({
        orderId,
        order: null,
        loading: false,
        error: e instanceof Error ? e.message : 'No se pudo cargar el detalle del pedido',
      });
    }
  }

  async function loadOrderChat(orderId: string) {
    setLoadingChatOrder(orderId);
    try {
      const res = await fetch(`/api/chat/admin/orders/${encodeURIComponent(orderId)}/messages`, {
        credentials: 'same-origin',
      });
      const json = await res.json().catch(() => null);
      const msgs = Array.isArray(json?.data?.messages)
        ? json.data.messages
        : Array.isArray(json?.data)
          ? json.data
          : [];
      setChatByOrder((prev) => ({ ...prev, [orderId]: msgs }));
    } catch {
      setChatByOrder((prev) => ({ ...prev, [orderId]: [] }));
    } finally {
      setLoadingChatOrder(null);
    }
  }

  async function resolveDispute(
    disputeId: string,
    decision: 'REFUND_TO_BUYER' | 'RELEASE_TO_SELLER'
  ) {
    const notes = (notesById[disputeId] ?? '').trim();
    if (notes.length < 5) {
      setError('Escribe un dictamen de al menos 5 caracteres antes de ejecutar el fallo.');
      return;
    }
    setSubmittingId(disputeId);
    setError('');
    setSuccessMsg('');
    try {
      await commerceFetch('/api/admin/disputes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dispute_id: disputeId, decision, notes }),
      });
      setSuccessMsg(
        decision === 'RELEASE_TO_SELLER'
          ? 'Disputa resuelta a favor del B2B. La orden de transferencia ya está disponible en "Listos para liberar".'
          : 'Disputa resuelta a favor del B2C. El reembolso ya está disponible en "Listos para liberar".'
      );
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo ejecutar la resolución');
    } finally {
      setSubmittingId(null);
    }
  }

  async function copyBankDetails(p: PayoutRecord) {
    const bank = extractBankDetails(p);
    const linkedDispute = p.order_id ? disputeByOrderId[p.order_id] : undefined;
    const info = getPayoutTypeInfo(p, linkedDispute);
    const amount = formatBOB(getPayoutAmount(p));
    const orderRef = p.order_id ? `#${p.order_id.slice(0, 8).toUpperCase()}` : p.id.slice(0, 8).toUpperCase();

    const text = [
      `MarketCloud Escrow - ${info.label}`,
      `Pedido: ${orderRef}`,
      `Monto: ${amount}`,
      `Banco: ${bank.bankName || 'No registrado'}`,
      `Titular: ${bank.holderName || 'No registrado'}`,
      `Cuenta: ${bank.accountNumber || 'No registrada'}`,
      bank.ci ? `CI: ${bank.ci}` : null,
      bank.accountType ? `Tipo: ${bank.accountType}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(p.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === p.id ? null : curr)), 2500);
    } catch {
      setError('No se pudo copiar al portapapeles. Copia los datos manualmente.');
    }
  }

  async function completePayout(payoutId: string) {
    const ref = (refByPayoutId[payoutId] ?? '').trim();
    if (ref.length < 3) {
      setError('Ingresa el número de comprobante bancario de la transferencia manual.');
      return;
    }
    setCompletingPayoutId(payoutId);
    setError('');
    setSuccessMsg('');
    try {
      await commerceFetch('/api/admin/payouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payout_id: payoutId, bank_reference: ref }),
      });
      setRefByPayoutId((prev) => ({ ...prev, [payoutId]: '' }));
      setSuccessMsg('Transferencia registrada. Los fondos fueron marcados como acreditados (SETTLED).');
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo marcar el desembolso como acreditado');
    } finally {
      setCompletingPayoutId(null);
    }
  }

  const HISTORY_FILTERS: { key: HistoryFilter; label: string }[] = [
    { key: 'ALL', label: 'Todos' },
    { key: 'DISPUTE_OPEN', label: 'Disputas pendientes' },
    { key: 'DISPUTE_RESOLVED', label: 'Disputas resueltas' },
    { key: 'PAYOUT_READY', label: 'Listos para transferir' },
    { key: 'PAYOUT_PENDING_BANK', label: 'Sin datos bancarios' },
    { key: 'PAYOUT_SETTLED', label: 'Fondos acreditados' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 text-slate-900 space-y-6 animate-fade-in">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-50 border border-amber-200 text-amber-800">
            Centro de Control Escrow {adminEmail ? `· ${adminEmail}` : ''}
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5 mt-2">
            <FiShield className="w-7 h-7 text-[#0284c7]" /> Custodia Escrow, Disputas y Desembolsos
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Resuelve disputas, ejecuta transferencias manuales a cuentas B2B/B2C (incluidos plazos vencidos de 48 h) y audita el historial completo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-300 text-slate-700 hover:text-[#0284c7] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto shadow-2xs transition-colors"
        >
          <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar todo</span>
        </button>
      </div>

      {/* Navegación de 3 secciones */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('disputes')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'disputes'
              ? 'bg-sky-50/90 border-[#0284c7] ring-1 ring-[#0284c7]/30 shadow-xs'
              : 'bg-white border-slate-200 hover:border-sky-300'
          }`}
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Sección 1
            </span>
            <span className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 mt-0.5">
              <FiAlertTriangle className="w-4 h-4 text-amber-600" /> Disputas activas
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900">
            {openDisputes.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('payouts')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'payouts'
              ? 'bg-sky-50/90 border-[#0284c7] ring-1 ring-[#0284c7]/30 shadow-xs'
              : 'bg-white border-slate-200 hover:border-sky-300'
          }`}
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Sección 2
            </span>
            <span className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 mt-0.5">
              <FiSend className="w-4 h-4 text-emerald-600" /> Listos para liberar
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-900">
            {readyPayoutsCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'history'
              ? 'bg-sky-50/90 border-[#0284c7] ring-1 ring-[#0284c7]/30 shadow-xs'
              : 'bg-white border-slate-200 hover:border-sky-300'
          }`}
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Sección 3
            </span>
            <span className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 mt-0.5">
              <FiList className="w-4 h-4 text-[#0284c7]" /> Historial y registros
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-700">
            {disputes.length + payouts.length}
          </span>
        </button>
      </div>

      {/* Alertas */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2"
        >
          <FiAlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <FiCheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
            {successMsg}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-44 rounded-2xl skeleton-shimmer border border-slate-200" />
          <div className="h-44 rounded-2xl skeleton-shimmer border border-slate-200" />
        </div>
      ) : (
        <>
          {/* ─── SECCIÓN 1: DISPUTAS ACTIVAS ─── */}
          {activeTab === 'disputes' && (
            <div className="space-y-6">
              {openDisputes.length === 0 ? (
                <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-10 text-center space-y-1.5 shadow-xs">
                  <FiCheckCircle className="w-9 h-9 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">Sin disputas pendientes de fallo</p>
                  <p className="text-xs text-slate-500">
                    Puedes consultar las disputas ya resueltas en la sección &quot;Historial y registros&quot;.
                  </p>
                </div>
              ) : (
                openDisputes.map((d) => {
                  const order = d.orders ?? d.order ?? null;
                  const orderId = d.order_id ?? order?.id ?? '';
                  const chatMsgs = orderId ? chatByOrder[orderId] : undefined;

                  return (
                    <article
                      key={d.id}
                      className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-sm p-6 space-y-5 shadow-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-base font-bold text-slate-900">
                              Pedido #{orderId.slice(0, 8).toUpperCase()}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border bg-amber-50 text-amber-800 border-amber-200">
                              Fondos retenidos · Pendiente de fallo
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            Abierta el {new Date(d.created_at).toLocaleString('es-BO')}
                          </p>
                        </div>

                        {order && (
                          <div className="text-left sm:text-right">
                            <span className="text-[11px] text-slate-500 uppercase font-semibold block">
                              Monto en Escrow
                            </span>
                            <span className="text-xl font-extrabold text-[#0284c7] flex items-center sm:justify-end gap-1">
                              <FiDollarSign className="w-4 h-4" />
                              {formatBOB(order.total)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs space-y-1">
                        <span className="font-bold text-red-800 uppercase tracking-wider text-[11px] block">
                          Motivo reportado por el comprador (B2C)
                        </span>
                        <p className="text-red-950 leading-relaxed">{d.reason}</p>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        <div className="space-y-2">
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <FiPackage className="text-[#0284c7]" /> Resumen del Pedido
                          </span>
                          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs min-h-[13rem]">
                            <div>
                              <span className="text-slate-500 block text-[11px]">Estado del pedido:</span>
                              <strong className="text-slate-900">{order?.status ?? 'DISPUTED'}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[11px]">Fecha de creación:</span>
                              <span className="text-slate-800 font-medium">
                                {order?.created_at
                                  ? new Date(order.created_at).toLocaleString('es-BO')
                                  : '—'}
                              </span>
                            </div>
                            {order?.shipping_address && (
                              <div>
                                <span className="text-slate-500 block text-[11px]">
                                  Dirección / referencia:
                                </span>
                                <span className="text-slate-800 font-medium">{order.shipping_address}</span>
                              </div>
                            )}
                            {order?.notes && (
                              <div>
                                <span className="text-slate-500 block text-[11px]">Notas del pedido:</span>
                                <span className="text-slate-800">{order.notes}</span>
                              </div>
                            )}
                            {order?.order_items && order.order_items.length > 0 && (
                              <div>
                                <span className="text-slate-500 block text-[11px] mb-1">Artículos:</span>
                                <ul className="space-y-1 text-slate-800 font-medium">
                                  {order.order_items.map((it, i) => (
                                    <li key={i}>
                                      {it.quantity}× {it.name_snapshot || it.product_name || 'Producto'} (
                                      {formatBOB(it.subtotal ?? Number(it.unit_price ?? 0) * it.quantity)})
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2 flex flex-col">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                              <FiMessageSquare className="text-[#0284c7]" /> Auditoría de Chat y Evidencias
                            </span>
                            {orderId && (
                              <button
                                type="button"
                                onClick={() => void loadOrderChat(orderId)}
                                disabled={loadingChatOrder === orderId}
                                className="text-[11px] font-semibold underline text-[#0284c7] hover:text-sky-800 cursor-pointer"
                              >
                                {loadingChatOrder === orderId ? 'Cargando...' : 'Cargar mensajes'}
                              </button>
                            )}
                          </div>

                          <div className="flex-1 min-h-[13rem] max-h-72 overflow-y-auto rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                            {!chatMsgs ? (
                              <p className="text-slate-500 italic">
                                Pulsa &quot;Cargar mensajes&quot; para auditar la conversación y fotografías del pedido.
                              </p>
                            ) : chatMsgs.length === 0 ? (
                              <p className="text-slate-500 italic">
                                No hay mensajes registrados en este pedido.
                              </p>
                            ) : (
                              chatMsgs.map((m) => {
                                const evidenceUrl = m.attachment_url
                                  ? buildMediaUrl(m.attachment_url)
                                  : undefined;
                                return (
                                  <div
                                    key={m.id}
                                    className="rounded-lg bg-white border border-slate-200/80 p-2.5 space-y-1.5 shadow-2xs"
                                  >
                                    <div className="flex justify-between text-[10px] text-slate-400">
                                      <strong className="text-slate-800 uppercase">
                                        {m.sender_role ?? 'Participante'}
                                      </strong>
                                      <span>{new Date(m.created_at).toLocaleString('es-BO')}</span>
                                    </div>
                                    {evidenceUrl && (
                                      <div className="space-y-1">
                                        <button
                                          type="button"
                                          onClick={() => setLightboxUrl(evidenceUrl)}
                                          className="block rounded-lg overflow-hidden border border-slate-200 cursor-pointer"
                                          title="Ampliar evidencia"
                                        >
                                          <img
                                            src={evidenceUrl}
                                            alt="Evidencia adjunta en chat"
                                            loading="lazy"
                                            className="max-h-40 w-auto object-cover"
                                          />
                                        </button>
                                        <a
                                          href={evidenceUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0284c7] hover:underline"
                                        >
                                          <FiExternalLink className="w-3 h-3" /> Inspeccionar imagen original
                                        </a>
                                      </div>
                                    )}
                                    {m.body && <p className="text-slate-800 whitespace-pre-wrap">{m.body}</p>}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        <label className="block text-xs font-bold text-slate-800">
                          Dictamen del Administrador (se registrará en el historial contable)
                        </label>
                        <input
                          type="text"
                          value={notesById[d.id] ?? ''}
                          onChange={(e) => setNotesById((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          placeholder="Ej: Evidencia fotográfica en chat confirma incumplimiento; procede reembolso total."
                          className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0284c7] focus:ring-2 focus:ring-sky-500/15"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            type="button"
                            disabled={submittingId === d.id}
                            onClick={() => void resolveDispute(d.id, 'REFUND_TO_BUYER')}
                            className="py-3 px-4 rounded-xl bg-[#0284c7] hover:bg-sky-700 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm transition-colors"
                          >
                            <FiRotateCcw className="w-4 h-4" />
                            <span>A favor del B2C (Reembolsar 100%)</span>
                          </button>

                          <button
                            type="button"
                            disabled={submittingId === d.id}
                            onClick={() => void resolveDispute(d.id, 'RELEASE_TO_SELLER')}
                            className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm transition-colors"
                          >
                            <FiCheckCircle className="w-4 h-4" />
                            <span>A favor del B2B (Liberar fondos)</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* ─── SECCIÓN 2: LISTOS PARA LIBERACIÓN DE FONDOS ─── */}
          {activeTab === 'payouts' && (
            <div className="space-y-5">
              {pendingPayouts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-10 text-center space-y-1.5 shadow-xs">
                  <FiCheckCircle className="w-9 h-9 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">No hay transferencias pendientes</p>
                  <p className="text-xs text-slate-500">
                    Cuando un pedido confirme entrega, cumpla las 48 horas sin disputa o se resuelva un reclamo, aparecerá aquí listo para transferir.
                  </p>
                </div>
              ) : (
                pendingPayouts.map((p) => {
                  const bank = extractBankDetails(p);
                  const linkedDispute = p.order_id ? disputeByOrderId[p.order_id] : undefined;
                  const typeInfo = getPayoutTypeInfo(p, linkedDispute);
                  const isMissingBank =
                    p.status === 'PENDING_BANK_INFO' || (!bank.bankName && !bank.accountNumber);

                  return (
                    <article
                      key={p.id}
                      className="rounded-2xl border border-slate-200/90 bg-white/95 p-6 space-y-4 shadow-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-base font-bold text-slate-900">
                              Pedido #{(p.order_id || p.id).slice(0, 8).toUpperCase()}
                            </span>
                            {p.order_id && (
                              <button
                                type="button"
                                onClick={() => void openOrderDetails(p.order_id)}
                                title="Ver productos y detalles del pedido"
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-[11px] font-semibold text-slate-700 hover:text-[#0284c7] cursor-pointer transition-colors"
                              >
                                <FiEye className="w-3.5 h-3.5" />
                                <span>Ver detalles</span>
                              </button>
                            )}
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                                typeInfo.isRefund
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {typeInfo.label}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                                isMissingBank
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              }`}
                            >
                              {isMissingBank ? 'Faltan datos bancarios' : 'Listo para transferir'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <FiClock className="w-3.5 h-3.5" />
                              Habilitado el {new Date(p.created_at).toLocaleString('es-BO')}
                            </span>
                            {p.trigger_reason && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-slate-700">{p.trigger_reason}</span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="text-left sm:text-right">
                          <span className="text-[11px] text-slate-500 uppercase font-semibold block">
                            Monto a transferir
                          </span>
                          <span className="text-2xl font-extrabold text-emerald-700">
                            {formatBOB(getPayoutAmount(p))}
                          </span>
                        </div>
                      </div>

                      {/* Bloque de datos bancarios desde MS1 + botón copiar */}
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <FiCreditCard className="w-4 h-4 text-[#0284c7]" />
                            Cuenta bancaria destino ({typeInfo.shortRole} — Snapshot MS1)
                          </span>
                          <button
                            type="button"
                            disabled={isMissingBank}
                            onClick={() => void copyBankDetails(p)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-sky-50 hover:border-[#0284c7] text-xs font-bold text-slate-700 hover:text-[#0284c7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
                          >
                            {copiedId === p.id ? (
                              <>
                                <FiCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">¡Datos copiados!</span>
                              </>
                            ) : (
                              <>
                                <FiCopy className="w-3.5 h-3.5" />
                                <span>Copiar datos para BNB Móvil</span>
                              </>
                            )}
                          </button>
                        </div>

                        {isMissingBank ? (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                            El beneficiario no tenía cuenta bancaria registrada al crearse esta orden. Pídele completar sus datos bancarios en <strong>Perfil y Cuenta</strong>.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                Banco
                              </span>
                              <strong className="text-slate-900">{bank.bankName || '—'}</strong>
                            </div>
                            <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                Nro. de cuenta
                              </span>
                              <strong className="font-mono text-slate-900">
                                {bank.accountNumber || '—'}
                              </strong>
                            </div>
                            <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                Titular
                              </span>
                              <strong className="text-slate-900">{bank.holderName || '—'}</strong>
                            </div>
                            <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                CI / Documento
                              </span>
                              <strong className="font-mono text-slate-900">{bank.ci || '—'}</strong>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Cierre manual con comprobante */}
                      <div className="flex flex-col sm:flex-row gap-3 pt-1">
                        <input
                          type="text"
                          value={refByPayoutId[p.id] ?? ''}
                          onChange={(e) =>
                            setRefByPayoutId((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="Nro. de comprobante / referencia ACH del BNB (ej: ACH-984512)"
                          className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0284c7] focus:ring-2 focus:ring-sky-500/15"
                        />
                        <button
                          type="button"
                          disabled={completingPayoutId === p.id || isMissingBank}
                          onClick={() => void completePayout(p.id)}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm transition-colors shrink-0"
                        >
                          <FiCheckCircle className="w-4 h-4" />
                          <span>
                            {completingPayoutId === p.id
                              ? 'Registrando...'
                              : 'Marcar fondos acreditados'}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* ─── SECCIÓN 3: HISTORIAL Y REGISTROS CON FILTROS ─── */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {HISTORY_FILTERS.map((f) => {
                  const active = historyFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setHistoryFilter(f.key)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0284c7] text-white border-[#0284c7] shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50 hover:border-sky-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {unifiedHistory.length === 0 ? (
                <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-10 text-center text-sm text-slate-500 shadow-xs">
                  No hay registros que coincidan con el filtro seleccionado.
                </div>
              ) : (
                <div className="space-y-3">
                  {unifiedHistory.map((item) => {
                    if (item.kind === 'dispute') {
                      const d = item.record;
                      const order = d.orders ?? d.order ?? null;
                      const orderId = d.order_id ?? order?.id ?? d.id;
                      const isOpen = d.status === 'OPEN';

                      return (
                        <article
                          key={item.id}
                          className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                Disputa
                              </span>
                              <span className="font-mono text-sm font-bold text-slate-900">
                                Pedido #{orderId.slice(0, 8).toUpperCase()}
                              </span>
                              <button
                                type="button"
                                onClick={() => void openOrderDetails(orderId)}
                                title="Ver detalle del pedido"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-[11px] font-semibold text-slate-600 hover:text-[#0284c7] cursor-pointer"
                              >
                                <FiEye className="w-3 h-3" /> Detalles
                              </button>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  isOpen
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : d.decision === 'REFUND_TO_BUYER'
                                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}
                              >
                                {isOpen
                                  ? 'Pendiente de fallo'
                                  : d.decision === 'RELEASE_TO_SELLER'
                                    ? 'Resuelta · A favor B2B'
                                    : d.decision === 'REFUND_TO_BUYER'
                                      ? 'Resuelta · Reembolso B2C'
                                      : 'Resuelta'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 line-clamp-2">
                              <strong>Motivo:</strong> {d.reason}
                            </p>
                            {d.resolution_notes && (
                              <p className="text-xs text-slate-500">
                                <strong>Dictamen:</strong> {d.resolution_notes}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400">
                              {new Date(d.resolved_at || d.created_at).toLocaleString('es-BO')}
                            </p>
                          </div>

                          {order && (
                            <div className="text-left sm:text-right shrink-0">
                              <span className="text-[10px] uppercase text-slate-400 font-bold block">
                                Monto
                              </span>
                              <span className="text-base font-extrabold text-slate-900">
                                {formatBOB(order.total)}
                              </span>
                            </div>
                          )}
                        </article>
                      );
                    }

                    const p = item.record;
                    const linkedDispute = p.order_id ? disputeByOrderId[p.order_id] : undefined;
                    const typeInfo = getPayoutTypeInfo(p, linkedDispute);
                    const bank = extractBankDetails(p);
                    const receipt = getPayoutReceipt(p);

                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                              Desembolso Escrow
                            </span>
                            <span className="font-mono text-sm font-bold text-slate-900">
                              Pedido #{(p.order_id || p.id).slice(0, 8).toUpperCase()}
                            </span>
                            {p.order_id && (
                              <button
                                type="button"
                                onClick={() => void openOrderDetails(p.order_id)}
                                title="Ver detalle del pedido"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-[11px] font-semibold text-slate-600 hover:text-[#0284c7] cursor-pointer"
                              >
                                <FiEye className="w-3 h-3" /> Detalles
                              </button>
                            )}
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                p.status === 'SETTLED'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : p.status === 'PENDING_BANK_INFO'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              }`}
                            >
                              {p.status === 'SETTLED'
                                ? 'Fondos acreditados (SETTLED)'
                                : p.status === 'PENDING_BANK_INFO'
                                  ? 'Sin datos bancarios'
                                  : 'Listo para transferir'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            {typeInfo.label}
                            {bank.bankName ? ` · ${bank.bankName}` : ''}
                            {bank.holderName ? ` (${bank.holderName})` : ''}
                          </p>
                          {receipt && (
                            <p className="text-xs text-emerald-700 font-mono font-semibold">
                              Comprobante: {receipt}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-400">
                            {new Date(p.settled_at || p.created_at).toLocaleString('es-BO')}
                          </p>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <span className="text-[10px] uppercase text-slate-400 font-bold block">
                            Monto
                          </span>
                          <span className="text-base font-extrabold text-emerald-700">
                            {formatBOB(getPayoutAmount(p))}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modal de detalles del pedido */}
      {orderModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalle del pedido"
          onClick={() => setOrderModal(null)}
          className="fixed inset-0 z-[9998] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[85dvh] overflow-y-auto p-6 space-y-4 text-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                  Detalle del pedido
                </span>
                <h3 className="font-mono text-base font-extrabold text-slate-900">
                  Pedido #{orderModal.orderId.slice(0, 8).toUpperCase()}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOrderModal(null)}
                aria-label="Cerrar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            {orderModal.loading ? (
              <div className="h-32 rounded-xl skeleton-shimmer border border-slate-200" />
            ) : orderModal.error ? (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <FiAlertCircle className="w-4 h-4 shrink-0" />
                <span>{orderModal.error}</span>
              </div>
            ) : orderModal.order ? (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="space-y-1">
                    <div>
                      <span className="text-slate-500">Estado: </span>
                      <strong className="text-slate-900">{orderModal.order.status}</strong>
                    </div>
                    {orderModal.order.customer_name && (
                      <div className="flex items-center gap-1 text-slate-700">
                        <FiUser className="w-3.5 h-3.5 text-slate-400" />
                        <span>{orderModal.order.customer_name}</span>
                      </div>
                    )}
                    <div className="text-slate-500">
                      {new Date(orderModal.order.created_at).toLocaleString('es-BO')}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Total</span>
                    <span className="text-lg font-extrabold text-[#0284c7]">
                      {formatBOB(orderModal.order.total)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <FiPackage className="w-3.5 h-3.5 text-[#0284c7]" /> Productos
                  </span>
                  {orderModal.order.order_items && orderModal.order.order_items.length > 0 ? (
                    orderModal.order.order_items.map((it, idx) => (
                      <div
                        key={it.id || idx}
                        className="flex justify-between items-center gap-2 py-1.5 border-b border-slate-200/70 last:border-0"
                      >
                        <span className="text-slate-800 font-medium">
                          <strong className="text-[#0284c7] mr-1.5">{it.quantity}×</strong>
                          {it.name_snapshot || it.product_name || it.name || it.product_id || 'Producto'}
                        </span>
                        <span className="font-semibold text-slate-700 shrink-0">
                          {formatBOB(it.subtotal ?? Number(it.unit_price ?? 0) * it.quantity)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 italic">Sin artículos detallados.</p>
                  )}
                </div>

                {orderModal.order.shipping_address && (
                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-sky-900 flex items-start gap-2">
                    <FiMapPin className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[10px] uppercase tracking-wider text-sky-800">
                        Dirección / referencia
                      </strong>
                      <p className="mt-0.5">{orderModal.order.shipping_address}</p>
                    </div>
                  </div>
                )}

                {orderModal.order.notes && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900 flex items-start gap-2">
                    <FiFileText className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[10px] uppercase tracking-wider text-amber-800">
                        Notas del pedido
                      </strong>
                      <p className="mt-0.5 whitespace-pre-wrap">{orderModal.order.notes}</p>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Lightbox para inspeccionar evidencias */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Evidencia ampliada"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[9999] bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-3"
        >
          <div className="flex items-center gap-3 self-end">
            <a
              href={lightboxUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FiExternalLink className="w-3.5 h-3.5" /> Abrir original
            </a>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Cerrar vista ampliada"
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
          <img
            src={lightboxUrl}
            alt="Evidencia ampliada"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82dvh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}