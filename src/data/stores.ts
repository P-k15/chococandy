import type { Store } from '@/types';

/** Stores and pincodes observed in #storeSelect / #mobileStoreSelect */
export const STORES: readonly Store[] = [
  { id: 3, name: 'CHITRADURGA', pincodes: ['577501', '577502'] },
  { id: 7, name: 'Davangere', pincodes: [] },
];

/** Flat shipping fee observed in https://decornxt.com/customer/cart.php Order Summary */
export const DEFAULT_SHIPPING_FEE = 50;

export const CURRENCY_SYMBOL = '₹';
