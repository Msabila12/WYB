import type {
  AppNotification, ChatMessage, CreateOrderInput, MenuItem, Order, OrderStatus, PaymentResult,
  Profile, ServiceArea, Slide, StaffInput,
} from '../types';

export type Unsub = () => void;
export interface AppSettings { aiEnabled: boolean }
export interface Thread { threadId: string; name: string; phone: string; last: string; at: string; unread: boolean }

export interface Api {
  mode: 'mock' | 'supabase';
  // auth
  getSession(): Promise<Profile | null>;
  signIn(phone: string, password: string): Promise<Profile>;
  signUp(input: { fullName: string; phone: string; password: string }): Promise<Profile>;
  signOut(): Promise<void>;
  updateProfile(patch: Partial<Pick<Profile, 'fullName' | 'region' | 'district'>>): Promise<Profile>;
  savePushToken(token: string): Promise<void>;
  // menu
  listMenu(): Promise<MenuItem[]>;
  saveMenuItem(item: Partial<MenuItem> & { name: string; price: number }, localImageUri?: string): Promise<MenuItem>;
  deleteMenuItem(id: string): Promise<void>;
  // orders
  createOrder(input: CreateOrderInput): Promise<Order>;
  payOrder(orderId: string, payPhone: string): Promise<PaymentResult>;
  listOrders(finishedLimit?: number): Promise<Order[]>;
  setOrderStatus(id: string, status: OrderStatus): Promise<Order>;
  assignCourier(orderId: string, courierId: string): Promise<Order>;
  cancelOrder(orderId: string): Promise<void>;
  rateOrder(orderId: string, stars: number, comment?: string): Promise<void>;
  deleteAccount(): Promise<void>;
  // staff (admin only)
  listStaff(): Promise<Profile[]>;
  createStaff(input: StaffInput): Promise<Profile>;
  updateStaff(id: string, patch: Partial<Pick<Profile, 'active' | 'regions' | 'districts' | 'fullName'>>): Promise<void>;
	resetPassword(userId: string, password: string): Promise<void>;
  // notifications + chat
  listNotifications(): Promise<AppNotification[]>;
  markNotificationsRead(): Promise<void>;
  listThreads(): Promise<Thread[]>;
  listMessages(threadId: string, limit?: number): Promise<ChatMessage[]>;
  sendMessage(threadId: string, body: string): Promise<ChatMessage>;
	deliveryStats(): Promise<DeliveryStats>;
  // onboarding + areas + settings
  listSlides(): Promise<Slide[]>;
  saveSlide(slide: Partial<Slide> & { title: string }, localImageUri?: string): Promise<Slide>;
  deleteSlide(id: string): Promise<void>;
  listAreas(): Promise<ServiceArea[]>;
  saveAreas(areas: ServiceArea[]): Promise<void>;
  getSettings(): Promise<AppSettings>;
  saveSettings(s: AppSettings): Promise<void>;
  // AI
  transcribe(audioUri: string): Promise<string>;
  aiSearch(query: string, items: MenuItem[]): Promise<string[]>;
  aiAssist(question: string, items: MenuItem[]): Promise<string>;
  // realtime ping: callback fires whenever something relevant to this user changed
  subscribe(cb: (tables?: string[]) => void): Unsub;
}

export interface DeliveryStats { todayAll: number; today: number; week: number; month: number; byCourierToday: Record<string, number> }