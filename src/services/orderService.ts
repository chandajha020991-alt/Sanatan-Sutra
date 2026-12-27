import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import { ADMIN_EMAIL, OperationType, db, handleFirestoreError } from '../firebase';
import type { BagItem, OrderItemData, OrderRecord, OrderStatus, ShippingDetails } from '../types';

export const ORDER_CONSTRAINTS = {
  FREE_COD_THRESHOLD: 999,
  FLAT_SHIPPING_FEE: 49,
  MAX_ITEMS: 20,
  MAX_NAME_LEN: 100,
  MAX_ADDRESS_LEN: 300,
  MAX_CITY_LEN: 80,
  MAX_NOTE_LEN: 200,
  PHONE_REGEX: /^[0-9]{10}$/,
  PIN_REGEX: /^[0-9]{6}$/,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
} as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function mapDocToOrder(snap: QueryDocumentSnapshot<DocumentData>): OrderRecord {
  const data = snap.data();
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: OrderItemData[] = rawItems.map((it: Record<string, unknown>) => ({
    productId: String(it.productId ?? ''),
    name: String(it.name ?? ''),
    deityLabel: String(it.deityLabel ?? ''),
    size: String(it.size ?? ''),
    quantity: Math.round(Number(it.quantity ?? 1)),
    price: Number(it.price ?? 0),
    mrp: Number(it.mrp ?? 0),
  }));

  return {
    id: snap.id,
    orderNumber: String(data.orderNumber ?? snap.id),
    customerUid: String(data.customerUid ?? ''),
    status: (data.status as OrderStatus) ?? 'confirmed',
    paymentMethod: (data.paymentMethod as OrderRecord['paymentMethod']) ?? 'cod',
    items,
    itemCount: Math.round(Number(data.itemCount ?? 0)),
    subtotal: Number(data.subtotal ?? 0),
    shippingFee: Number(data.shippingFee ?? 0),
    total: Number(data.total ?? 0),
    shippingFullName: String(data.shippingFullName ?? ''),
    shippingPhone: String(data.shippingPhone ?? ''),
    shippingEmail: String(data.shippingEmail ?? ''),
    shippingAddress: String(data.shippingAddress ?? ''),
    shippingCity: String(data.shippingCity ?? ''),
    shippingPinCode: String(data.shippingPinCode ?? ''),
    trackingNote: String(data.trackingNote ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === ADMIN_EMAIL) return true;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    // Non-admins may receive permission denied if reading an absent record
    console.warn('Admin check skipped:', adminPath, error instanceof Error ? error.message : String(error));
    return false;
  }
}

export async function createOrderInFirestore(
  user: User,
  bagItems: BagItem[],
  shipping: ShippingDetails,
): Promise<OrderRecord> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account to place your order.');
  }
  if (bagItems.length === 0) {
    throw new Error('Your bag is empty.');
  }
  if (bagItems.length > ORDER_CONSTRAINTS.MAX_ITEMS) {
    throw new Error(`Orders are limited to ${ORDER_CONSTRAINTS.MAX_ITEMS} distinct line items.`);
  }

  const sanitizedItems: OrderItemData[] = bagItems.map((item) => ({
    productId: item.productId.trim().slice(0, 64),
    name: item.name.trim().slice(0, 100),
    deityLabel: item.deityLabel.trim().slice(0, 40),
    size: item.size.trim().slice(0, 16),
    quantity: Math.min(10, Math.max(1, Math.round(item.quantity))),
    price: Math.round(item.price),
    mrp: Math.round(Math.max(item.mrp, item.price)),
  }));

  const itemCount = sanitizedItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = sanitizedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shippingFee =
    subtotal >= ORDER_CONSTRAINTS.FREE_COD_THRESHOLD ? 0 : ORDER_CONSTRAINTS.FLAT_SHIPPING_FEE;
  const total = subtotal + shippingFee;

  const fullName = shipping.fullName.trim().slice(0, ORDER_CONSTRAINTS.MAX_NAME_LEN);
  const phone = shipping.phone.trim();
  const address = shipping.address.trim().slice(0, ORDER_CONSTRAINTS.MAX_ADDRESS_LEN);
  const city = shipping.city.trim().slice(0, ORDER_CONSTRAINTS.MAX_CITY_LEN);
  const pinCode = shipping.pinCode.trim();

  if (!fullName) throw new Error('Please enter your full name.');
  if (!ORDER_CONSTRAINTS.PHONE_REGEX.test(phone)) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }
  if (address.length < 8) {
    throw new Error('Please enter your complete delivery address.');
  }
  if (!city) throw new Error('Please enter your city.');
  if (!ORDER_CONSTRAINTS.PIN_REGEX.test(pinCode)) {
    throw new Error('Please enter a valid 6-digit Indian PIN code.');
  }

  const orderNumber = `SS-${Math.floor(100000 + Math.random() * 900000)}`;
  const orderId = `${orderNumber}-${Date.now().toString(36)}`;
  const docPath = `orders/${orderId}`;

  const payload = {
    orderNumber,
    customerUid: user.uid,
    status: 'confirmed' as OrderStatus,
    paymentMethod: shipping.paymentMethod,
    items: sanitizedItems,
    itemCount,
    subtotal,
    shippingFee,
    total,
    shippingFullName: fullName,
    shippingPhone: phone,
    shippingEmail: user.email,
    shippingAddress: address,
    shippingCity: city,
    shippingPinCode: pinCode,
    trackingNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  const now = Date.now();
  return {
    id: orderId,
    orderNumber,
    customerUid: user.uid,
    status: 'confirmed',
    paymentMethod: shipping.paymentMethod,
    items: sanitizedItems,
    itemCount,
    subtotal,
    shippingFee,
    total,
    shippingFullName: fullName,
    shippingPhone: phone,
    shippingEmail: user.email,
    shippingAddress: address,
    shippingCity: city,
    shippingPinCode: pinCode,
    trackingNote: '',
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export function subscribeCustomerOrders(
  uid: string,
  onData: (orders: OrderRecord[]) => void,
  onError: (err: Error) => void,
): () => void {
  const path = 'orders';
  const q = query(collection(db, path), where('customerUid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const mapped = snapshot.docs.map(mapDocToOrder).sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(mapped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAllOrdersForAdmin(
  onData: (orders: OrderRecord[]) => void,
  onError: (err: Error) => void,
): () => void {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map(mapDocToOrder));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function updateOrderStatusAsAdmin(
  orderId: string,
  status: OrderStatus,
  trackingNote: string,
): Promise<void> {
  const path = `orders/${orderId}`;
  const cleanNote = trackingNote.trim().slice(0, ORDER_CONSTRAINTS.MAX_NOTE_LEN);
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      trackingNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOwnOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function escapeCsvCell(value: string): string {
  const trimmed = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadOrdersCsv(orders: OrderRecord[]): void {
  const header = [
    'Order Number',
    'Date',
    'Status',
    'Customer Name',
    'Phone',
    'Email',
    'Address',
    'City',
    'PIN Code',
    'Payment',
    'Items',
    'Subtotal (INR)',
    'Shipping (INR)',
    'Total (INR)',
    'Tracking Note',
  ];

  const rows = orders.map((o) => [
    o.orderNumber,
    new Date(o.createdAtMs).toLocaleString('en-IN'),
    ORDER_STATUS_LABELS[o.status],
    o.shippingFullName,
    o.shippingPhone,
    o.shippingEmail,
    o.shippingAddress,
    o.shippingCity,
    o.shippingPinCode,
    o.paymentMethod.toUpperCase(),
    o.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join('; '),
    String(o.subtotal),
    String(o.shippingFee),
    String(o.total),
    o.trackingNote,
  ]);

  const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sanatan-sutra-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
