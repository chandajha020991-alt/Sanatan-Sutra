export type GenderFilter = 'all' | 'men' | 'women' | 'kids';

export type AgeTier =
  | 'all'
  | 'infant'
  | 'toddler'
  | 'kids'
  | 'genz'
  | 'professionals'
  | 'classic'
  | 'seniors';

export type DeityGroup =
  | 'all'
  | 'shiva'
  | 'krishna'
  | 'devi'
  | 'ganesha'
  | 'vishnu'
  | 'elements';

export type MotifId = 'sri-yantra' | 'bindu-grid' | 'surya-halo' | 'padma-line';

export type OrderStatus = 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export type PaymentMethod = 'upi' | 'rupay' | 'cod';

export interface Product {
  id: string;
  name: string;
  deityLabel: string;
  deityGroup: Exclude<DeityGroup, 'all'>;
  gender: Exclude<GenderFilter, 'all'>;
  ageTiers: Exclude<AgeTier, 'all'>[];
  motif: MotifId;
  motifLabel: string;
  metaNote: string;
  price: number;
  mrp: number;
  imageUrl: string;
  imageAlt: string;
  description: string;
  fabric: string;
  fit: string;
  care: string;
  sizes: string[];
  isBundle?: boolean;
}

export interface BagItem {
  key: string;
  productId: string;
  name: string;
  price: number;
  mrp: number;
  size: string;
  quantity: number;
  imageUrl: string;
  deityLabel: string;
  isBundle?: boolean;
}

export interface SacredMotif {
  id: MotifId;
  name: string;
  deities: string;
  meaning: string;
  deityGroups: Exclude<DeityGroup, 'all'>[];
}

export interface DeityEntry {
  name: string;
  group: Exclude<DeityGroup, 'all'>;
  motif: MotifId;
  symbol: string;
}

export interface ShippingDetails {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  paymentMethod: PaymentMethod;
}

export interface OrderItemData {
  productId: string;
  name: string;
  deityLabel: string;
  size: string;
  quantity: number;
  price: number;
  mrp: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerUid: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  items: OrderItemData[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  shippingFullName: string;
  shippingPhone: string;
  shippingEmail: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPinCode: string;
  trackingNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}
