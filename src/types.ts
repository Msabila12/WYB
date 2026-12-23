export type Role = 'customer' | 'admin' | 'courier';
export type MealTime = 'breakfast' | 'lunch' | 'dinner';
export type ItemKind = 'food' | 'drink';
export type OrderStatus =
  | 'pending_payment' | 'received' | 'preparing' | 'ready' | 'on_the_way' | 'arrived' | 'delivered' | 'cancelled';
export type Fulfillment = 'delivery' | 'pickup';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed';

export interface Profile {
  id: string;
  role: Role;
  fullName: string;
  phone: string;           // normalised 255XXXXXXXXX
  email?: string;
  regions: string[];       // admin/courier work regions
  districts: string[];     // admin/courier work districts
  active: boolean;
  region?: string;         // customer onboarding choice
  district?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  kind: ItemKind;
  mealTimes: MealTime[];
  ingredients: string[];
  regions: string[];       // empty = everywhere
  available: boolean;
  createdAt: string;
  orderCount: number;
}

export interface OrderLine { menuItemId: string; name: string; unitPrice: number; qty: number }

export interface Order {
  id: string;
  code: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  courierId?: string;
  courierName?: string;
  courierPhone?: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  region: string;
  district: string;
  ward: string;
  note: string;
  lines: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  payPhone: string;
  paymentStatus: PaymentStatus;
  paymentRef?: string;
  createdAt: string;
  updatedAt: string;
  rating?: number;
  ratingComment?: string;
}

export interface AppNotification { id: string; userId: string; title: string; body: string; orderId?: string; read: boolean; createdAt: string }
export interface ChatMessage { id: string; threadId: string; senderId: string; fromStaff: boolean; body: string; createdAt: string; senderName?: string }
export interface Slide { id: string; title: string; body: string; imageUrl?: string; sort: number; visible: boolean }
export interface ServiceArea { region: string; district: string; enabled: boolean; deliveryFee: number }

export interface CreateOrderInput {
  lines: { menuItemId: string; qty: number }[];
  fulfillment: Fulfillment;
  region: string; district: string; ward: string; note: string; payPhone: string;
}
export interface PaymentResult { status: PaymentStatus; reference?: string; message?: string }
export interface StaffInput { fullName: string; phone: string; password: string; role: 'admin' | 'courier'; regions: string[]; districts: string[] }
