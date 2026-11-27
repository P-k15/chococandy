import type { ReactNode } from 'react';
import { AuthProvider } from './AuthContext';
import { CartProvider } from './CartContext';
import { StoreProvider } from './StoreContext';
import { WishlistProvider } from './WishlistContext';

/** Root provider tree composing Auth, Store, Cart, and Wishlist state providers. */
export function AppProviders({ children }: { readonly children: ReactNode }) {
  return (
    <AuthProvider>
      <StoreProvider>
        <CartProvider>
          <WishlistProvider>{children}</WishlistProvider>
        </CartProvider>
      </StoreProvider>
    </AuthProvider>
  );
}
