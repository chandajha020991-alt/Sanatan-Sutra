import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  ShieldCheck,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../firebase';
import {
  ORDER_CONSTRAINTS,
  ORDER_STATUS_LABELS,
  downloadOrdersCsv,
  subscribeAllOrdersForAdmin,
  updateOrderStatusAsAdmin,
} from '../services/orderService';
import type { OrderRecord, OrderStatus } from '../types';

interface AdminOrdersModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const STATUS_OPTIONS: OrderStatus[] = ['confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];

function StatusBadge({ status }: { status: OrderStatus }) {
  const Icon =
    status === 'delivered'
      ? CheckCircle2
      : status === 'shipped'
        ? Truck
        : status === 'cancelled'
          ? XCircle
          : Package;

  const tone =
    status === 'delivered'
      ? 'text-dark-secondary'
      : status === 'cancelled'
        ? 'text-dark-error'
        : status === 'shipped'
          ? 'text-dark-tertiary'
          : 'text-dark-primary';

  return (
    <span className={`inline-flex items-center gap-1.5 font-label text-label-sm ${tone}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{ORDER_STATUS_LABELS[status].toUpperCase()}</span>
    </span>
  );
}

interface AdminOrderRowProps {
  order: OrderRecord;
}

function AdminOrderRow({ order }: AdminOrderRowProps) {
  const [draftStatus, setDraftStatus] = useState<OrderStatus>(order.status);
  const [draftNote, setDraftNote] = useState<string>(order.trackingNote);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [copied, setCopied] = useState(false);
  const [rowError, setRowError] = useState('');

  useEffect(() => {
    setDraftStatus(order.status);
    setDraftNote(order.trackingNote);
  }, [order.status, order.trackingNote]);

  const hasChanges = draftStatus !== order.status || draftNote.trim() !== order.trackingNote;

  const handleSave = async () => {
    setSaving(true);
    setRowError('');
    try {
      await updateOrderStatusAsAdmin(order.id, draftStatus, draftNote);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1600);
    } catch (error) {
      setRowError(error instanceof Error ? error.message : 'Could not update order.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyAddress = async () => {
    const text = [
      order.shippingFullName,
      `Phone: ${order.shippingPhone}`,
      order.shippingAddress,
      `${order.shippingCity} - ${order.shippingPinCode}`,
      `Order: ${order.orderNumber} (${order.paymentMethod.toUpperCase()} · ₹${order.total})`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <article className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 flex flex-col gap-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-dark-outline-variant/70">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-headline text-title-md text-dark-on-surface tabular-nums">
            #{order.orderNumber}
          </span>
          <span className="font-label text-label-sm text-dark-on-surface-variant tabular-nums">
            {new Date(order.createdAtMs).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
          <span className="font-label text-label-sm text-dark-on-surface-variant">
            {order.paymentMethod.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge status={order.status} />
          <span className="font-headline text-title-md text-dark-primary tabular-nums">
            ₹{order.total.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Customer Shipping & Items */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-5 flex flex-col gap-1.5 font-body text-body-md">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-dark-on-surface-variant">CUSTOMER &amp; SHIPPING</span>
            <button
              type="button"
              onClick={handleCopyAddress}
              className="inline-flex items-center gap-1 font-label text-[11px] text-dark-primary hover:underline whitespace-nowrap"
            >
              {copied ? <Check className="w-3 h-3" /> : <ClipboardCopy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="font-semibold text-dark-on-surface">{order.shippingFullName}</p>
          <a
            href={`tel:${order.shippingPhone}`}
            className="inline-flex items-center gap-1.5 text-dark-primary hover:underline font-label text-label-sm tabular-nums"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{order.shippingPhone}</span>
          </a>
          <span className="inline-flex items-center gap-1.5 text-dark-on-surface-variant font-label text-label-sm break-all">
            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{order.shippingEmail}</span>
          </span>
          <span className="inline-flex items-start gap-1.5 text-dark-on-surface-variant text-sm pt-0.5">
            <MapPin className="w-3.5 h-3.5 shrink-0 mt-1 text-dark-primary" aria-hidden="true" />
            <span>
              {order.shippingAddress}, {order.shippingCity} – {order.shippingPinCode}
            </span>
          </span>
        </div>

        <div className="md:col-span-7 flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-dark-on-surface-variant">
            ITEMS ({order.itemCount})
          </span>
          <div className="flex flex-col gap-1.5">
            {order.items.map((item, idx) => (
              <div
                key={`${order.id}-${item.productId}-${item.size}-${idx}`}
                className="flex items-center justify-between gap-2 text-sm py-1 border-b border-dark-outline-variant/40 last:border-b-0"
              >
                <div className="min-w-0">
                  <span className="text-dark-on-surface font-medium">{item.name}</span>
                  <span className="text-dark-on-surface-variant font-label text-label-sm ml-2">
                    Size {item.size} · ×{item.quantity}
                  </span>
                </div>
                <span className="font-label text-label-sm text-dark-on-surface tabular-nums shrink-0">
                  ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-end gap-4 pt-1 font-label text-label-sm text-dark-on-surface-variant tabular-nums">
            <span>Subtotal: ₹{order.subtotal.toLocaleString('en-IN')}</span>
            <span>Shipping: {order.shippingFee === 0 ? 'FREE' : `₹${order.shippingFee}`}</span>
          </div>
        </div>
      </div>

      {/* Fulfillment Controls */}
      <div className="pt-3 border-t border-dark-outline-variant/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <select
          aria-label={`Order status for ${order.orderNumber}`}
          value={draftStatus}
          onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
          className="h-10 px-3 rounded-md bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-sm focus:border-dark-primary focus:outline-none sm:w-40 shrink-0"
        >
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {ORDER_STATUS_LABELS[status]}
            </option>
          ))}
        </select>

        <input
          type="text"
          maxLength={ORDER_CONSTRAINTS.MAX_NOTE_LEN}
          value={draftNote}
          onChange={(e) => setDraftNote(e.target.value)}
          placeholder="Add courier name or tracking number (visible to customer)"
          className="flex-1 h-10 px-3 rounded-md bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-outline font-body text-sm focus:border-dark-primary focus:outline-none"
        />

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !hasChanges}
          className="h-10 px-4 rounded-full bg-dark-primary text-dark-on-primary font-label text-label-sm hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
        >
          {savedFlag ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Saved</span>
            </>
          ) : saving ? (
            <span>Saving…</span>
          ) : (
            <span>Save Update</span>
          )}
        </button>
      </div>

      {rowError && (
        <p role="alert" className="font-label text-label-sm text-dark-error">
          {rowError}
        </p>
      )}
    </article>
  );
}

export function AdminOrdersModal({
  open,
  onClose,
  user,
  authReady,
  isAdmin,
  onSignIn,
  onSignOut,
}: AdminOrdersModalProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !authReady || !isAdmin) {
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const unsub = subscribeAllOrdersForAdmin(
      (data) => {
        setOrders(data);
        setLoading(false);
      },
      (err) => {
        setErrorMsg(err.message);
        setLoading(false);
      },
    );
    return unsub;
  }, [open, authReady, isAdmin]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = statusFilter === 'all' || o.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.shippingFullName.toLowerCase().includes(q) ||
        o.shippingPhone.includes(q) ||
        o.shippingCity.toLowerCase().includes(q) ||
        o.shippingPinCode.includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const metrics = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'cancelled');
    const pending = orders.filter((o) => o.status === 'confirmed' || o.status === 'packed').length;
    const delivered = orders.filter((o) => o.status === 'delivered').length;
    const revenue = active.reduce((sum, o) => sum + o.total, 0);
    return { total: orders.length, pending, delivered, revenue };
  }, [orders]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg('');
    try {
      await onSignIn();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Sign-in cancelled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Orders Dashboard"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-full md:h-[88vh] md:rounded-md bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 md:px-6 py-4 bg-dark-surface-container border-b border-dark-outline-variant flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ShieldCheck className="w-5 h-5 text-dark-primary shrink-0" aria-hidden="true" />
            <div className="flex flex-col min-w-0">
              <h2 className="font-headline text-title-lg text-dark-on-surface leading-none truncate">
                ADMIN ORDERS PANEL
              </h2>
              <span className="font-label text-label-sm text-dark-primary pt-1 truncate">
                {user ? user.email : 'OWNER ACCESS ONLY'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && orders.length > 0 && (
              <button
                type="button"
                onClick={() => downloadOrdersCsv(filteredOrders)}
                className="h-9 px-3 rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            )}
            {user && (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="h-9 px-3 rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface hover:border-dark-primary transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface hover:bg-dark-surface-container-highest transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col gap-5">
          {!authReady ? (
            <p className="font-label text-label-sm text-dark-on-surface-variant py-12 text-center">
              Checking account session…
            </p>
          ) : !user ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-12">
              <div className="w-14 h-14 rounded-full bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center text-dark-primary">
                <ShieldCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-headline text-headline-md text-dark-on-surface">
                Sign in to view customer orders
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant max-w-md">
                Customer phone numbers, addresses, and live orders are restricted to the store owner account ({ADMIN_EMAIL}).
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="mt-2 h-11 px-6 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {authBusy ? 'Signing in…' : 'Sign in with Google'}
              </button>
              {errorMsg && (
                <p role="alert" className="font-body text-body-md text-dark-error max-w-md">
                  {errorMsg}
                </p>
              )}
            </div>
          ) : !isAdmin ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-12">
              <h3 className="font-headline text-headline-md text-dark-on-surface">
                Store owner access required
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant max-w-md">
                You are signed in as <strong className="text-dark-on-surface">{user.email}</strong>. Only the authorized owner account ({ADMIN_EMAIL}) can view all customer orders. You can view your own receipts inside the Bag drawer.
              </p>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="mt-2 h-10 px-5 rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary transition-colors"
              >
                Switch Account
              </button>
            </div>
          ) : (
            <>
              {/* Metrics Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">TOTAL ORDERS</span>
                  <span className="font-headline text-headline-md text-dark-on-surface tabular-nums">
                    {metrics.total}
                  </span>
                </div>
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">TO FULFILL</span>
                  <span className="font-headline text-headline-md text-dark-primary tabular-nums">
                    {metrics.pending}
                  </span>
                </div>
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">DELIVERED</span>
                  <span className="font-headline text-headline-md text-dark-secondary tabular-nums">
                    {metrics.delivered}
                  </span>
                </div>
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">ACTIVE REVENUE</span>
                  <span className="font-headline text-headline-md text-dark-on-surface tabular-nums">
                    ₹{metrics.revenue.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Filter & Search Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {(['all', ...STATUS_OPTIONS] as const).map((status) => {
                    const active = statusFilter === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setStatusFilter(status)}
                        className={`shrink-0 px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-dark-primary text-dark-on-primary border-dark-primary'
                            : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                        }`}
                      >
                        {status === 'all' ? 'All' : ORDER_STATUS_LABELS[status]}
                      </button>
                    );
                  })}
                </div>

                <div className="relative md:w-72 shrink-0">
                  <Search
                    className="w-4 h-4 text-dark-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, phone, order #…"
                    className="w-full h-10 pl-9 pr-3 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-outline font-body text-sm focus:border-dark-primary focus:outline-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md bg-dark-error-container border border-dark-error/40 p-3 font-body text-sm text-dark-on-error-container"
                >
                  {errorMsg}
                </div>
              )}

              {loading ? (
                <p className="font-label text-label-sm text-dark-on-surface-variant py-12 text-center">
                  Loading live orders…
                </p>
              ) : filteredOrders.length === 0 ? (
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-8 text-center flex flex-col items-center gap-2">
                  <Package className="w-8 h-8 text-dark-primary opacity-80" aria-hidden="true" />
                  <h3 className="font-headline text-title-lg text-dark-on-surface">No orders yet</h3>
                  <p className="font-body text-body-md text-dark-on-surface-variant max-w-sm">
                    {orders.length === 0
                      ? 'When customers complete checkout on your store, their orders will appear here live.'
                      : 'No orders match your current status filter or search query.'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredOrders.map((order) => (
                    <AdminOrderRow key={order.id} order={order} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
