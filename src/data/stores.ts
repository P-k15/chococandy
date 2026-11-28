import type { Store } from '@/types';

/** Stores and pincodes observed in #storeSelect / #mobileStoreSelect */
export const STORES: readonly Store[] = [
  { id: 3, name: 'CHITRADURGA', pincodes: ['577501', '577502'] },
  { id: 7, name: 'Davangere', pincodes: [] },
];

/** Flat shipping fee observed in https://decornxt.com/customer/cart.php Order Summary */
export const DEFAULT_SHIPPING_FEE = 50;

/** Free delivery threshold in INR. Orders with subtotal strictly greater than ₹399 get free shipping. */
export const FREE_DELIVERY_THRESHOLD = 399;

export const CURRENCY_SYMBOL = '₹';
