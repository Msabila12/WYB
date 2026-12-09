import type { Role } from '../types';
export const homeFor = (role: Role) => (role === 'admin' ? '/(admin)/orders' : role === 'courier' ? '/(courier)/active' : '/(customer)/home') as '/(admin)/orders' | '/(courier)/active' | '/(customer)/home';
