import type { NavItem, Store } from '@/types';
import { ROUTES } from './routes';

/** 6 desktop top navbar links observed in .navbar-custom */
export const DESKTOP_NAV_ITEMS: readonly NavItem[] = [
  { id: 'home', label: 'Home', to: ROUTES.HOME, iconClass: 'fas fa-home', exact: true },
  { id: 'products', label: 'Products', to: ROUTES.PRODUCTS, iconClass: 'fas fa-box' },
  { id: 'events', label: 'Events', to: ROUTES.EVENTS, iconClass: 'fas fa-glass-cheers' },
  { id: 'cart', label: 'Cart', to: ROUTES.CART, iconClass: 'fas fa-shopping-cart' },
  { id: 'login', label: 'Login', to: ROUTES.LOGIN, iconClass: 'fas fa-sign-in-alt' },
  { id: 'register', label: 'Register', to: ROUTES.REGISTER, iconClass: 'fas fa-user-plus' },
];

/** 5 mobile bottom tab bar links observed in .mobile-bottom-nav (omits Register) */
export const MOBILE_BOTTOM_NAV_ITEMS: readonly NavItem[] = [
  { id: 'home', label: 'Home', to: ROUTES.HOME, iconClass: 'fas fa-home', exact: true },
  { id: 'products', label: 'Products', to: ROUTES.PRODUCTS, iconClass: 'fas fa-box' },
  { id: 'events', label: 'Events', to: ROUTES.EVENTS, iconClass: 'fas fa-glass-cheers' },
  { id: 'cart', label: 'Cart', to: ROUTES.CART, iconClass: 'fas fa-shopping-cart' },
  { id: 'login', label: 'Login', to: ROUTES.LOGIN, iconClass: 'fas fa-user' },
];

/** Store dropdown options observed in #storeSelect and #mobileStoreSelect */
export const INITIAL_STORE_OPTIONS: readonly Store[] = [
  { id: 3, name: 'CHITRADURGA', pincodes: ['577501', '577502'] },
  { id: 7, name: 'Davangere', pincodes: [] },
];
