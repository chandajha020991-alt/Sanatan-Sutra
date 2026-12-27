import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  ORDER_CONSTRAINTS,
  ORDER_STATUS_LABELS,
  cancelOwnOrder,
} from '../services/orderService';
import type { BagItem, OrderRecord, ShippingDetails } from '../types';
import { ImageWithFallback } from './SacredMotifSvg';

interface BagDrawerProps {
  open: boolean;
  onClose: () => void;
  items: BagItem[];
  orders: OrderRecord[];
  user: User | null;
  onSignIn: () => Promise<void>;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onPlaceOrder: (shipping: ShippingDetails) => Promise<OrderRecord>;
}

type DrawerView = 'bag' | 'checkout' | 'confirmed' | 'orders';

export function BagDrawer({
  open,
  onClose,
  items,
  orders,
  user,
  onSignIn,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
}: BagDrawerProps) {
  const [view, setView] = useState<DrawerView>('bag');
  const [latestOrder, setLatestOrder] = useState<OrderRecord | null>(null);
  const [formError, setFormError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [shipping, setShipping] = useState<ShippingDetails>({
    fullName: '',
    phone: '',
    address: '',
    city: '',
    pinCode: '',
    paymentMethod: 'upi',
  });

  useEffect(() => {
    if (user?.displayName && !shipping.fullName) {
      setShipping((prev) => ({ ...prev, fullName: prev.fullName || user.displayName || '' }));
    }
  }, [user, shipping.fullName]);

  useEffect(() => {
    if (!open) return;
    if (view === 'confirmed' && items.length > 0) {
      setView('bag');
    }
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

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const mrpTotal = items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
  const totalSavings = mrpTotal - subtotal;
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= ORDER_CONSTRAINTS.FREE_COD_THRESHOLD
      ? 0
      : ORDER_CONSTRAINTS.FLAT_SHIPPING_FEE;
  const grandTotal = subtotal + shippingFee;
  const remainingForFreeCod = Math.max(0, ORDER_CONSTRAINTS.FREE_COD_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / ORDER_CONSTRAINTS.FREE_COD_THRESHOLD) * 100));

  const handleSignInClick = async () => {
    setSigningIn(true);
    setFormError('');
    try {
      await onSignIn();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Google sign-in was cancelled.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setFormError('Please sign in with Google first so we can securely save and link your order.');
      return;
    }
    if (!shipping.fullName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!ORDER_CONSTRAINTS.PHONE_REGEX.test(shipping.phone.trim())) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (shipping.address.trim().length < 8) {
      setFormError('Please enter your complete delivery address.');
      return;
    }
    if (!shipping.city.trim()) {
      setFormError('Please enter your city.');
      return;
    }
    if (!ORDER_CONSTRAINTS.PIN_REGEX.test(shipping.pinCode.trim())) {
      setFormError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const created = await onPlaceOrder({
        ...shipping,
        fullName: shipping.fullName.trim(),
        phone: shipping.phone.trim(),
        address: shipping.address.trim(),
        city: shipping.city.trim(),
        pinCode: shipping.pinCode.trim(),
      });
      setLatestOrder(created);
      setView('confirmed');
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not submit your order right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelOwnOrder(orderId);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-dark-surface-container-low border-l border-dark-outline-variant text-dark-on-surface flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-4 py-3.5 border-b border-dark-outline-variant flex items-center justify-between gap-3 bg-dark-surface-container">
          <div className="flex items-center gap-2.5 min-w-0">
            {(view === 'checkout' || view === 'orders') && (
              <button
                type="button"
                aria-label="Back to bag"
                onClick={() => {
                  setFormError('');
                  setView('bag');
                }}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md text-dark-on-surface leading-none truncate">
                {view === 'bag' && `YOUR BAG (${totalCount})`}
                {view === 'checkout' && 'CHECKOUT DETAILS'}
                {view === 'confirmed' && 'ORDER CONFIRMED'}
                {view === 'orders' && `MY ORDERS (${orders.length})`}
              </span>
              <span className="font-label text-label-sm text-dark-primary pt-1">
                {view === 'bag' && 'INCL. GST · PAN-INDIA'}
                {view === 'checkout' && 'CLOUD SAVED · SSL SECURED'}
                {view === 'confirmed' && 'RECEIVED BY STORE OWNER'}
                {view === 'orders' && (user ? 'SYNCED TO ACCOUNT' : 'SIGN IN TO VIEW')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {view === 'bag' && (user || orders.length > 0) && (
              <button
                type="button"
                onClick={() => setView('orders')}
                className="h-9 px-3 rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface hover:border-dark-primary transition-colors whitespace-nowrap"
              >
                Orders ({orders.length})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bag drawer"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface hover:bg-dark-surface-container-highest transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* BAG VIEW */}
          {view === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-12">
                  <div className="w-14 h-14 rounded-full bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center text-dark-primary">
                    <ShoppingBag className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-title-lg text-dark-on-surface">Your bag is empty</h3>
                  <p className="font-body text-body-md text-dark-on-surface-variant max-w-xs">
                    Explore sacred minimalist pieces for Men, Women, and Kids starting at ₹499.
                  </p>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-5 py-2.5 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors whitespace-nowrap"
                    >
                      Explore Lines
                    </button>
                    {orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setView('orders')}
                        className="px-4 py-2.5 rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-body text-label-lg text-dark-on-surface hover:border-dark-primary transition-colors whitespace-nowrap"
                      >
                        View Orders
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* Free COD Threshold Bar */}
                  <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-on-surface">
                        <Truck className="w-3.5 h-3.5 text-dark-primary shrink-0" aria-hidden="true" />
                        {remainingForFreeCod === 0 ? (
                          <span className="text-dark-secondary">Unlocked Free COD &amp; Express Shipping</span>
                        ) : (
                          <span className="tabular-nums">
                            Add ₹{remainingForFreeCod.toLocaleString('en-IN')} more for Free COD
                          </span>
                        )}
                      </span>
                      <span className="font-label text-label-sm text-dark-primary tabular-nums">{progressPct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-dark-surface-container-lowest overflow-hidden">
                      <div
                        className="h-full rounded-full bg-dark-primary transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="flex flex-col gap-3">
                    {items.map((item) => (
                      <div
                        key={item.key}
                        className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-3 flex gap-3"
                      >
                        <ImageWithFallback
                          src={item.imageUrl}
                          alt={item.name}
                          fallbackLabel={item.deityLabel}
                          className="w-18 h-22 rounded-sm object-cover object-top bg-dark-surface-container-lowest shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-label text-label-sm text-dark-primary truncate">
                                {item.deityLabel} · SIZE {item.size}
                              </p>
                              <h4 className="font-headline text-title-md text-dark-on-surface truncate">
                                {item.name}
                              </h4>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => onRemoveItem(item.key)}
                              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-dark-on-surface-variant hover:text-dark-error hover:bg-dark-surface-container-high transition-colors shrink-0"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                            <div className="inline-flex items-center rounded-full bg-dark-surface-container-low border border-dark-outline-variant h-8">
                              <button
                                type="button"
                                aria-label={`Decrease ${item.name} quantity`}
                                onClick={() => onUpdateQty(item.key, -1)}
                                className="w-8 h-8 inline-flex items-center justify-center text-dark-on-surface hover:text-dark-primary"
                              >
                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <span className="w-6 text-center font-label text-label-sm tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase ${item.name} quantity`}
                                onClick={() => onUpdateQty(item.key, 1)}
                                className="w-8 h-8 inline-flex items-center justify-center text-dark-on-surface hover:text-dark-primary"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <div className="flex items-baseline gap-1.5 tabular-nums">
                              <span className="font-headline text-title-md text-dark-primary">
                                ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                              </span>
                              <span className="font-label text-label-sm text-dark-on-surface-variant line-through">
                                ₹{(item.mrp * item.quantity).toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {/* CHECKOUT FORM VIEW */}
          {view === 'checkout' && (
            <form id="checkout-form" onSubmit={(e) => void handleCheckoutSubmit(e)} className="flex flex-col gap-3.5" noValidate>
              {/* Account Gate */}
              {!user ? (
                <div className="rounded-md bg-dark-surface-container border border-dark-primary/50 p-3.5 flex flex-col gap-2.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-sm text-dark-primary">STEP 1 · VERIFY ACCOUNT</span>
                    <p className="font-body text-sm text-dark-on-surface-variant">
                      Sign in with Google so your order is securely delivered to the store owner and synced to your account.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleSignInClick()}
                    className="h-10 px-4 rounded-full bg-dark-primary text-dark-on-primary font-label text-label-sm hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {signingIn ? 'Signing in…' : 'Sign in with Google'}
                  </button>
                </div>
              ) : (
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-dark-on-surface-variant truncate">
                    Ordering as <span className="text-dark-on-surface">{user.email}</span>
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-dark-secondary shrink-0" aria-hidden="true" />
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label htmlFor="full-name" className="font-label text-label-sm text-dark-on-surface-variant">
                  FULL NAME
                </label>
                <input
                  id="full-name"
                  type="text"
                  maxLength={ORDER_CONSTRAINTS.MAX_NAME_LEN}
                  value={shipping.fullName}
                  onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                  placeholder="Aarav Sharma"
                  className="h-11 px-3 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-outline font-body text-body-md focus:border-dark-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="phone-number" className="font-label text-label-sm text-dark-on-surface-variant">
                  MOBILE NUMBER (10 DIGITS)
                </label>
                <input
                  id="phone-number"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={shipping.phone}
                  onChange={(e) =>
                    setShipping({ ...shipping, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })
                  }
                  placeholder="9876543210"
                  className="h-11 px-3 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-outline font-label text-body-md tabular-nums focus:border-dark-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="address" className="font-label text-label-sm text-dark-on-surface-variant">
                  DELIVERY ADDRESS
                </label>
                <textarea
                  id="address"
                  rows={2}
                  maxLength={ORDER_CONSTRAINTS.MAX_ADDRESS_LEN}
                  value={shipping.address}
                  onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                  placeholder="House/Flat No., Street, Landmark"
                  className="p-3 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-outline font-body text-body-md focus:border-dark-primary focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="city" className="font-label text-label-sm text-dark-on-surface-variant">
                    CITY
                  </label>
                  <input
                    id="city"
                    type="text"
                    maxLength={ORDER_CONSTRAINTS.MAX_CITY_LEN}
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    placeholder="Jaipur"
                    className="h-11 px-3 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-outline font-body text-body-md focus:border-dark-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="pincode" className="font-label text-label-sm text-dark-on-surface-variant">
                    PIN CODE
                  </label>
                  <input
                    id="pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={shipping.pinCode}
                    onChange={(e) =>
                      setShipping({ ...shipping, pinCode: e.target.value.replace(/\D/g, '').slice(0, 6) })
                    }
                    placeholder="302001"
                    className="h-11 px-3 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-outline font-label text-body-md tabular-nums focus:border-dark-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <span className="font-label text-label-sm text-dark-on-surface-variant">PAYMENT PREFERENCE</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'upi', label: 'UPI' },
                      { id: 'rupay', label: 'RuPay' },
                      { id: 'cod', label: 'COD' },
                    ] as const
                  ).map((method) => {
                    const active = shipping.paymentMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setShipping({ ...shipping, paymentMethod: method.id })}
                        className={`h-10 rounded-md font-label text-label-sm border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-dark-primary text-dark-on-primary border-dark-primary'
                            : 'bg-dark-surface-container text-dark-on-surface border-dark-outline-variant hover:border-dark-primary'
                        }`}
                      >
                        {method.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-md bg-dark-error-container border border-dark-error/40 px-3 py-2 font-body text-sm text-dark-on-error-container"
                >
                  {formError}
                </p>
              )}

              <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-3 flex items-center gap-2 text-dark-on-surface-variant font-label text-label-sm">
                <Lock className="w-4 h-4 text-dark-primary shrink-0" aria-hidden="true" />
                <span>Order details are saved securely for store fulfillment. No online card charge is taken yet.</span>
              </div>
            </form>
          )}

          {/* ORDER CONFIRMED VIEW */}
          {view === 'confirmed' && latestOrder && (
            <div className="flex flex-col gap-4 py-4">
              <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col items-center text-center gap-2.5">
                <CheckCircle2 className="w-10 h-10 text-dark-secondary" aria-hidden="true" />
                <span className="font-label text-label-sm text-dark-primary">
                  ORDER #{latestOrder.orderNumber}
                </span>
                <h3 className="font-headline text-headline-md text-dark-on-surface text-balance">
                  Order Received — Preparing Shipment
                </h3>
                <p className="font-body text-body-md text-dark-on-surface-variant">
                  Thank you, {latestOrder.shippingFullName}. Your order has been sent to Sanatan Sutra for fulfillment to{' '}
                  {latestOrder.shippingCity} ({latestOrder.shippingPinCode}).
                </p>
              </div>

              <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 flex flex-col gap-2.5">
                <span className="font-label text-label-sm text-dark-on-surface-variant">RECEIPT SUMMARY</span>
                {latestOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${item.size}-${idx}`}
                    className="flex items-center justify-between gap-2 font-body text-body-md"
                  >
                    <span className="text-dark-on-surface truncate">
                      {item.name} ({item.size}) × {item.quantity}
                    </span>
                    <span className="font-label text-label-md text-dark-primary tabular-nums shrink-0">
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-dark-outline-variant flex items-center justify-between font-label text-label-sm">
                  <span className="text-dark-on-surface-variant">
                    Payment · {latestOrder.paymentMethod.toUpperCase()}
                  </span>
                  <span className="font-headline text-title-md text-dark-on-surface tabular-nums">
                    ₹{latestOrder.total.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setView('bag');
                  onClose();
                }}
                className="w-full h-11 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors"
              >
                Continue Exploring
              </button>
            </div>
          )}

          {/* PAST ORDERS VIEW */}
          {view === 'orders' && (
            <div className="flex flex-col gap-3">
              {!user ? (
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-6 text-center flex flex-col items-center gap-3">
                  <p className="font-body text-body-md text-dark-on-surface-variant">
                    Sign in with Google to view your synced orders and delivery updates.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSignInClick()}
                    className="h-10 px-5 rounded-full bg-dark-primary text-dark-on-primary font-label text-label-sm"
                  >
                    Sign in with Google
                  </button>
                </div>
              ) : orders.length === 0 ? (
                <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-6 text-center flex flex-col items-center gap-2">
                  <Package className="w-7 h-7 text-dark-primary" aria-hidden="true" />
                  <p className="font-body text-body-md text-dark-on-surface-variant">
                    No orders found for {user.email} yet.
                  </p>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-primary tabular-nums">
                        <Package className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>#{order.orderNumber}</span>
                      </span>
                      <span
                        className={`font-label text-label-sm ${
                          order.status === 'cancelled'
                            ? 'text-dark-error'
                            : order.status === 'delivered'
                              ? 'text-dark-secondary'
                              : 'text-dark-on-surface'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status].toUpperCase()}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-dark-on-surface">
                      {order.items.map((i) => `${i.name} (${i.size}) ×${i.quantity}`).join(', ')}
                    </p>
                    {order.trackingNote && (
                      <p className="rounded-sm bg-dark-surface-container-low border border-dark-outline-variant/60 px-2.5 py-1.5 font-label text-label-sm text-dark-primary">
                        Update: {order.trackingNote}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-dark-outline-variant/60 font-label text-label-sm text-dark-on-surface-variant tabular-nums">
                      <span>
                        {order.shippingCity} · {order.paymentMethod.toUpperCase()}
                      </span>
                      <div className="flex items-center gap-3">
                        {order.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={cancellingId === order.id}
                            onClick={() => void handleCancelOrder(order.id)}
                            className="text-dark-error hover:underline disabled:opacity-50"
                          >
                            {cancellingId === order.id ? 'Cancelling…' : 'Cancel'}
                          </button>
                        )}
                        <span className="text-dark-on-surface font-semibold">
                          ₹{order.total.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Drawer Footer Totals & Action */}
        {(view === 'bag' || view === 'checkout') && items.length > 0 && (
          <div className="p-4 border-t border-dark-outline-variant bg-dark-surface-container flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 font-label text-label-sm tabular-nums">
              <div className="flex items-center justify-between text-dark-on-surface-variant">
                <span>Subtotal (Incl. GST)</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              {totalSavings > 0 && (
                <div className="flex items-center justify-between text-dark-secondary">
                  <span>Bundle &amp; Line Savings</span>
                  <span>-₹{totalSavings.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-dark-on-surface-variant">
                <span>Pan-India Shipping</span>
                <span>{shippingFee === 0 ? 'FREE' : `₹${shippingFee}`}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-dark-outline-variant text-dark-on-surface">
                <span className="font-headline text-title-md">Total Payable</span>
                <span className="font-headline text-title-lg text-dark-primary">
                  ₹{grandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {view === 'bag' ? (
              <button
                type="button"
                onClick={() => setView('checkout')}
                className="w-full h-11 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting || !user}
                className="w-full h-11 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap tabular-nums"
              >
                <span>
                  {submitting
                    ? 'Saving Order…'
                    : `Place Order · ₹${grandTotal.toLocaleString('en-IN')}`}
                </span>
                {!submitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
