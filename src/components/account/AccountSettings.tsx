import { useEffect, useState } from 'react';
import {
  FiUser,
  FiShield,
  FiCreditCard,
  FiLock,
  FiCheckCircle,
  FiAlertCircle,
  FiX,
  FiRefreshCw,
  FiShoppingBag,
  FiLogOut,
  FiArrowRight,
  FiCheck,
  FiGrid,
  FiKey,
  FiInfo,
  FiZap,
  FiAward,
} from 'react-icons/fi';
import { ProfileIdentity } from './ProfileIdentity';
import type { BankInfo } from '../../lib/types/types';

type Profile = {
  id: string | null;
  role: 'B2B' | 'B2C';
  email: string | null;
  store_id: string | null;
  display_name?: string | null;
  full_name?: string | null;
};

type PlanState = {
  loading: boolean;
  canAcceptOrders: boolean | null;
};

type TabKey = 'identity' | 'banking' | 'security';

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  const obj = await r.json();
  if (!r.ok || !obj.success) {
    throw new Error(typeof obj.error === 'string' ? obj.error : 'Error de consulta');
  }
  return obj.data as T;
}

export function AccountSettings({ variant = 'customer' }: { variant?: 'customer' | 'merchant' }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bankInfo, setBankInfo] = useState<BankInfo | null>(null);
  const [planState, setPlanState] = useState<PlanState>({ loading: false, canAcceptOrders: null });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('banking');

  // Formulario de cuenta bancaria destino
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [accountType, setAccountType] = useState<'AHORRO' | 'CORRIENTE'>('AHORRO');
  const [currentPassword, setCurrentPassword] = useState('');
  const [editingBank, setEditingBank] = useState(false);

  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  function hydrateBankForm(data: BankInfo | null) {
    setBankName(data?.bank_name ?? '');
    setAccountNumber(data?.account_number ?? '');
    setAccountHolder(data?.account_holder ?? '');
    setDocumentId(data?.document_id ?? '');
    setAccountType(data?.account_type === 'CORRIENTE' ? 'CORRIENTE' : 'AHORRO');
    setCurrentPassword('');
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, bankResult] = await Promise.all([
          getJson<Profile>('/api/profile/me'),
          fetch('/api/profile/bank-info', { credentials: 'same-origin', cache: 'no-store' })
            .then(async (r) => {
              const json = await r.json().catch(() => null);
              if (r.ok && json?.success) return (json.data ?? null) as BankInfo | null;
              return null;
            })
            .catch(() => null),
        ]);
        if (cancelled) return;
        setProfile(p);
        setBankInfo(bankResult);
        hydrateBankForm(bankResult);
      } catch (e) {
        if (!cancelled) {
          setNotification({
            type: 'error',
            text: e instanceof Error ? e.message : 'No se pudo cargar la información de tu perfil',
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isMerchant = variant === 'merchant' || profile?.role === 'B2B';
  const merchantStoreId = profile?.store_id || (isMerchant ? profile?.id : null);

  useEffect(() => {
    if (!isMerchant || !merchantStoreId) return;
    let cancelled = false;
    setPlanState({ loading: true, canAcceptOrders: null });

    fetch(`/api/stores/${encodeURIComponent(merchantStoreId)}`, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        const allowed = json?.data?.can_accept_orders;
        if (!cancelled) {
          setPlanState({
            loading: false,
            canAcceptOrders: typeof allowed === 'boolean' ? allowed : null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setPlanState({ loading: false, canAcceptOrders: null });
      });

    return () => {
      cancelled = true;
    };
  }, [isMerchant, merchantStoreId]);

  async function handleSaveBankInfo(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!currentPassword.trim()) {
      setFormError('Ingresa tu contraseña actual para confirmar los cambios.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/profile/bank-info', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: currentPassword,
          bank_name: bankName.trim(),
          account_number: accountNumber.trim(),
          account_holder: accountHolder.trim(),
          document_id: documentId.trim(),
          account_type: accountType,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error ?? 'No se pudo actualizar la cuenta bancaria');
      }

      const saved: BankInfo = json.data ?? {
        bank_name: bankName.trim(),
        account_number: accountNumber.trim(),
        account_holder: accountHolder.trim(),
        document_id: documentId.trim(),
        account_type: accountType,
      };
      setBankInfo(saved);
      hydrateBankForm(saved);
      setEditingBank(false);
      setNotification({
        type: 'success',
        text: 'Tu cuenta bancaria destino se actualizó correctamente.',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al guardar los datos bancarios');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/session', { method: 'DELETE', credentials: 'same-origin' });
    window.location.assign('/login');
  }

  const displayName =
    profile?.display_name || profile?.full_name || profile?.email?.split('@')[0] || 'Mi Perfil';
  const hasBankAccount = Boolean(bankInfo?.account_number && bankInfo?.bank_name);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="h-32 rounded-2xl skeleton-shimmer border border-slate-200" />
        <div className="h-24 rounded-2xl skeleton-shimmer border border-slate-200" />
        <div className="h-72 rounded-2xl skeleton-shimmer border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5 text-slate-900 animate-fade-in">
      {/* Alertas */}
      {notification && (
        <div
          role="status"
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 shadow-xs ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2.5 text-sm font-medium">
            {notification.type === 'success' ? (
              <FiCheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <FiAlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span>{notification.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="p-1 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="Cerrar aviso"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Cabecera de Identidad + Pestañas */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-500 flex items-center justify-center text-white text-xl font-bold shadow-md shadow-sky-500/20 shrink-0">
              {displayName ? displayName.charAt(0).toUpperCase() : <FiUser className="w-6 h-6" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{displayName}</h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <FiShield className="w-3 h-3" /> Verificado
                </span>
                <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                  {isMerchant ? 'Comercio B2B' : 'Comprador B2C'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 truncate">{profile?.email || 'Correo verificado en sesión'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            <a
              href={isMerchant ? '/panel' : '/mis-pedidos'}
              className="px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-slate-700 hover:text-sky-700 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              {isMerchant ? <FiGrid className="w-4 h-4" /> : <FiShoppingBag className="w-4 h-4" />}
              <span>{isMerchant ? 'Panel B2B' : 'Mis Pedidos'}</span>
            </a>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-semibold border border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              title="Cerrar sesión"
            >
              <FiLogOut className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Navegación por pestañas */}
        <div
          role="tablist"
          aria-label="Secciones de cuenta"
          className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'identity'}
            onClick={() => setActiveTab('identity')}
            className={`py-2.5 px-2 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'identity'
                ? 'bg-gradient-to-r from-sky-600 to-cyan-500 text-white shadow-sm shadow-sky-500/20'
                : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            <FiUser className="w-4 h-4 shrink-0" />
            <span>Datos</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'banking'}
            onClick={() => setActiveTab('banking')}
            className={`py-2.5 px-2 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'banking'
                ? 'bg-gradient-to-r from-sky-600 to-cyan-500 text-white shadow-sm shadow-sky-500/20'
                : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            <FiCreditCard className="w-4 h-4 shrink-0" />
            <span>Cuenta Bancaria</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            onClick={() => setActiveTab('security')}
            className={`py-2.5 px-2 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'security'
                ? 'bg-gradient-to-r from-sky-600 to-cyan-500 text-white shadow-sm shadow-sky-500/20'
                : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            <FiShield className="w-4 h-4 shrink-0" />
            <span>Seguridad</span>
          </button>
        </div>
      </section>

      {/* BANNER DE PLAN EXCLUSIVO PARA COMERCIOS B2B */}
      {isMerchant && (
        <section
          aria-label="Estado del plan comercial"
          className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 shadow-sm ${
            planState.canAcceptOrders === true
              ? 'bg-gradient-to-r from-emerald-50 via-white to-sky-50 border-emerald-200'
              : 'bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 border-sky-500 text-white shadow-md shadow-sky-600/15'
          }`}
        >
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  planState.canAcceptOrders === true
                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                    : 'bg-white/20 text-white border border-white/25 backdrop-blur-xs'
                }`}
              >
                {planState.canAcceptOrders === true ? (
                  <FiAward className="w-5 h-5" />
                ) : (
                  <FiZap className="w-5 h-5" />
                )}
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${
                      planState.canAcceptOrders === true
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-white/20 text-white'
                    }`}
                  >
                    {planState.loading
                      ? 'Verificando plan...'
                      : planState.canAcceptOrders === true
                        ? 'Plan Activo'
                        : 'Cambia a Pro'}
                  </span>
                </div>

                <h2
                  className={`text-base sm:text-lg font-bold leading-snug ${
                    planState.canAcceptOrders === true ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {planState.canAcceptOrders === true
                    ? 'Tu tienda tiene las ventas en línea habilitadas'
                    : 'Hazte Pro y activa ventas con QR y custodia Escrow'}
                </h2>
                <p
                  className={`text-xs leading-relaxed ${
                    planState.canAcceptOrders === true ? 'text-slate-600' : 'text-white/90'
                  }`}
                >
                  {planState.canAcceptOrders === true
                    ? 'Puedes recibir pagos protegidos, gestionar pedidos y comunicarte con compradores.'
                    : 'Actualmente tu tienda opera en modo catálogo. Mejora tu plan para recibir pedidos y cobrar con custodia segura.'}
                </p>
              </div>
            </div>

            <a
              href="/planes"
              className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all shrink-0 ${
                planState.canAcceptOrders === true
                  ? 'bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 shadow-xs'
                  : 'bg-white hover:bg-sky-50 text-sky-700 shadow-md'
              }`}
            >
              <span>{planState.canAcceptOrders === true ? 'Gestionar plan' : 'Hazte Pro'}</span>
              <FiArrowRight className="w-4 h-4" />
            </a>
          </div>
        </section>
      )}

      {/* PESTAÑA 1: Datos Personales */}
      {activeTab === 'identity' && (
        <section className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-5 sm:p-7 shadow-sm">
          <ProfileIdentity
            embedded
            onNameUpdated={(newName) =>
              setProfile((prev) => (prev ? { ...prev, display_name: newName, full_name: newName } : prev))
            }
          />
        </section>
      )}

      {/* PESTAÑA 2: Cuenta Bancaria Destino */}
      {activeTab === 'banking' && (
        <section className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-5 sm:p-7 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <h2 className="text-base sm:text-lg font-bold flex items-center gap-2 text-slate-900">
                <FiCreditCard className="w-5 h-5 text-sky-600 shrink-0" />
                {isMerchant ? 'Cuenta Bancaria de Cobros' : 'Cuenta Bancaria de Reembolso'}
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {isMerchant
                  ? 'Cuenta bancaria destino donde se acreditan las ventas liberadas desde la custodia Escrow.'
                  : 'Cuenta bancaria destino utilizada para devoluciones en caso de disputas resueltas a tu favor.'}
              </p>
            </div>

            {!editingBank && (
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  hydrateBankForm(bankInfo);
                  setEditingBank(true);
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 text-white text-xs font-bold shadow-md shadow-sky-500/20 hover:brightness-105 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <FiLock className="w-3.5 h-3.5" />
                <span>{hasBankAccount ? 'Actualizar cuenta' : 'Configurar cuenta'}</span>
              </button>
            )}
          </div>

          {/* Tarjeta visual de cuenta registrada */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            <div className="md:col-span-7 relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br from-slate-900 via-slate-800 to-black border border-slate-700/60 shadow-xl flex flex-col justify-between min-h-[210px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-cyan-500/15 blur-2xl"
              />

              <div className="relative flex justify-between items-start gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                    {bankInfo?.bank_name || 'Cuenta Destino'}
                  </span>
                  <p className="text-xs text-white/55">
                    {bankInfo?.account_type === 'CORRIENTE'
                      ? 'Cuenta Corriente · BOB'
                      : 'Caja de Ahorro · BOB'}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                    hasBankAccount
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {hasBankAccount ? 'Registrada' : 'Sin configurar'}
                </span>
              </div>

              <div className="relative my-5">
                <span className="text-[10px] uppercase tracking-wider text-white/45 block mb-1">
                  Número de cuenta
                </span>
                <p className="text-base sm:text-xl font-mono font-bold tracking-widest text-white">
                  {bankInfo?.account_number
                    ? `**** **** ${bankInfo.account_number.slice(-4)}`
                    : '•••• •••• •••• ••••'}
                </p>
              </div>

              <div className="relative flex justify-between items-end text-xs gap-4">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase text-white/45 block">Titular</span>
                  <span className="font-semibold text-white/95 truncate block">
                    {bankInfo?.account_holder || displayName}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] uppercase text-white/45 block">CI / NIT</span>
                  <span className="font-semibold text-white/95">
                    {bankInfo?.document_id || '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col justify-center p-5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <FiShield className="w-4 h-4 text-sky-600 shrink-0" />
                <span>Resumen de destino</span>
              </div>
              {hasBankAccount ? (
                <dl className="space-y-2 text-slate-600">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Banco</dt>
                    <dd className="font-semibold text-slate-800 text-right">{bankInfo?.bank_name}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Tipo</dt>
                    <dd className="font-semibold text-slate-800">{bankInfo?.account_type}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Documento</dt>
                    <dd className="font-semibold text-slate-800">{bankInfo?.document_id}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-slate-500 leading-relaxed">
                  Aún no has registrado una cuenta bancaria. Configúrala para recibir liquidaciones o reembolsos sin demoras.
                </p>
              )}
            </div>
          </div>

          {/* Formulario protegido con contraseña actual */}
          {editingBank && (
            <form
              onSubmit={handleSaveBankInfo}
              className="rounded-2xl bg-slate-50/90 border border-slate-200 p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {hasBankAccount ? 'Actualizar cuenta bancaria' : 'Registrar cuenta bancaria'}
                </h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditingBank(false);
                    setFormError('');
                    hydrateBankForm(bankInfo);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2"
                >
                  <FiAlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="bankName" className="block text-xs font-semibold text-slate-700">
                    Banco *
                  </label>
                  <input
                    id="bankName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Ej: Banco Unión, BNB, Bisa..."
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="accountType" className="block text-xs font-semibold text-slate-700">
                    Tipo de cuenta *
                  </label>
                  <select
                    id="accountType"
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as 'AHORRO' | 'CORRIENTE')}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 cursor-pointer"
                  >
                    <option value="AHORRO">Caja de Ahorro (AHORRO)</option>
                    <option value="CORRIENTE">Cuenta Corriente (CORRIENTE)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="accountNumber" className="block text-xs font-semibold text-slate-700">
                    Número de cuenta *
                  </label>
                  <input
                    id="accountNumber"
                    type="text"
                    required
                    minLength={4}
                    maxLength={50}
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Ej: 10000012345678"
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="documentId" className="block text-xs font-semibold text-slate-700">
                    CI / NIT del titular *
                  </label>
                  <input
                    id="documentId"
                    type="text"
                    required
                    minLength={4}
                    maxLength={40}
                    value={documentId}
                    onChange={(e) => setDocumentId(e.target.value)}
                    placeholder="Ej: 1234567 CH"
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="accountHolder" className="block text-xs font-semibold text-slate-700">
                    Nombre completo del titular *
                  </label>
                  <input
                    id="accountHolder"
                    type="text"
                    required
                    minLength={3}
                    maxLength={120}
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    placeholder="Nombre tal como figura en el banco"
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 pt-2 border-t border-slate-200/80">
                  <label htmlFor="bankPassword" className="block text-xs font-semibold text-slate-700">
                    Contraseña actual (requerida para guardar) *
                  </label>
                  <input
                    id="bankPassword"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditingBank(false);
                    setFormError('');
                    hydrateBankForm(bankInfo);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 hover:brightness-105 text-white text-xs font-bold shadow-sm shadow-sky-500/20 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busy ? (
                    <FiRefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FiCheck className="w-3.5 h-3.5" />
                  )}
                  <span>{busy ? 'Guardando...' : 'Guardar cuenta bancaria'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl bg-sky-50/80 border border-sky-200/80 p-3.5 text-xs text-sky-900 flex items-start gap-2.5">
            <FiInfo className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Por seguridad, cualquier modificación a tu cuenta bancaria destino requiere confirmar tu contraseña actual.
            </p>
          </div>
        </section>
      )}

      {/* PESTAÑA 3: Seguridad y Accesos */}
      {activeTab === 'security' && (
        <section className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-5 sm:p-7 space-y-5 shadow-sm">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <FiShield className="w-5 h-5 text-sky-600" />
              Seguridad de la Cuenta
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Resumen de protecciones activas y accesos rápidos de tu sesión.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <FiKey className="w-4 h-4 text-sky-600" /> Sesión protegida
              </span>
              <p className="text-slate-600 leading-relaxed">
                Autenticación mediante cookie{' '}
                <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-slate-200">
                  HttpOnly
                </code>{' '}
                verificada contra MS1.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <FiLock className="w-4 h-4 text-emerald-600" /> Cuenta bancaria blindada
              </span>
              <p className="text-slate-600 leading-relaxed">
                Cada cambio en los datos bancarios valida tu contraseña directamente en MS1 y cuenta con protección anti-CSRF.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap gap-2">
              <a
                href="/mis-pedidos"
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <FiShoppingBag className="w-4 h-4" /> Ir a Mis Pedidos
              </a>
              {isMerchant && (
                <a
                  href="/panel"
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs font-semibold text-slate-700 hover:text-sky-700 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FiGrid className="w-4 h-4" /> Ir al Panel B2B
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <FiLogOut className="w-4 h-4" />
              <span>Cerrar sesión en este dispositivo</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
