import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components';
import { AppShell } from '@/components/layout/AppShell';
import { MAINTENANCE_MODE } from '@/config/maintenance';
import { LEGACY_ROUTES, ROUTES } from '@/config/routes';
import { AppProviders } from '@/context';
import {
  AccountPage,
  AdminOverviewPage,
  CartPage,
  CheckoutPage,
  ContactUsPage,
  EventsPage,
  ForgotPasswordPage,
  GrievanceRedressalPage,
  HomePage,
  LoginPage,
  MaintenancePage,
  NotFoundPage,
  OrdersPage,
  PrivacyPolicyPage,
  ProductDetailPage,
  ProductsPage,
  RefundPolicyPage,
  RegisterPage,
  SelectStorePage,
  ShippingPolicyPage,
  SplashPage,
  TermsAndConditionsPage,
  WishlistPage,
} from '@/pages';

/** Route table wiring canonical SPA paths and legacy .php aliases */
export function AppRoutes() {
  return (
    <Routes>
      {/* Shared Storefront Shell Routes */}
      <Route element={<AppShell />}>
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path={LEGACY_ROUTES.HOME} element={<HomePage />} />

        <Route path={ROUTES.PRODUCTS} element={<ProductsPage />} />
        <Route path={LEGACY_ROUTES.PRODUCTS} element={<ProductsPage />} />

        <Route path={ROUTES.PRODUCT_DETAIL} element={<ProductDetailPage />} />
        <Route path={LEGACY_ROUTES.PRODUCT_DETAIL} element={<ProductDetailPage />} />

        <Route
          path={ROUTES.EVENTS}
          element={
            <ProtectedRoute>
              <EventsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={LEGACY_ROUTES.EVENTS}
          element={
            <ProtectedRoute>
              <EventsPage />
            </ProtectedRoute>
          }
        />

        <Route path={ROUTES.CART} element={<CartPage />} />
        <Route path={LEGACY_ROUTES.CART} element={<CartPage />} />

        <Route
          path={ROUTES.CHECKOUT}
          element={
            <ProtectedRoute>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={LEGACY_ROUTES.CHECKOUT}
          element={
            <ProtectedRoute>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WISHLIST}
          element={
            <ProtectedRoute>
              <WishlistPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ORDERS}
          element={
            <ProtectedRoute>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ORDER_DETAIL}
          element={
            <ProtectedRoute>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ACCOUNT}
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.PROFILE}
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={LEGACY_ROUTES.ACCOUNT}
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={LEGACY_ROUTES.PROFILE}
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_OVERVIEW}
          element={
            <ProtectedRoute>
              <AdminOverviewPage />
            </ProtectedRoute>
          }
        />

        <Route path={ROUTES.SELECT_STORE} element={<SelectStorePage />} />
        <Route path={LEGACY_ROUTES.SELECT_STORE} element={<SelectStorePage />} />

        {/* Legal, Business Policy & Support Routes */}
        <Route path={ROUTES.PRIVACY_POLICY} element={<PrivacyPolicyPage />} />
        <Route path={ROUTES.TERMS_AND_CONDITIONS} element={<TermsAndConditionsPage />} />
        <Route path={ROUTES.SHIPPING_POLICY} element={<ShippingPolicyPage />} />
        <Route path={ROUTES.REFUND_POLICY} element={<RefundPolicyPage />} />
        <Route path={ROUTES.CONTACT_US} element={<ContactUsPage />} />
        <Route path={ROUTES.GRIEVANCE_REDRESSAL} element={<GrievanceRedressalPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Standalone Auth Routes */}
      <Route path={ROUTES.LOGIN} element={<LoginPage />} />
      <Route path={LEGACY_ROUTES.LOGIN} element={<LoginPage />} />

      <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
      <Route path={LEGACY_ROUTES.REGISTER} element={<RegisterPage />} />

      <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
      <Route path={LEGACY_ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />

      {/* Standalone Brand Splash Route */}
      <Route path={ROUTES.SPLASH} element={<SplashPage />} />
      <Route path={LEGACY_ROUTES.SPLASH} element={<SplashPage />} />
    </Routes>
  );
}

/** Root application component with reversible maintenance gate, AppProviders, and BrowserRouter */
export function App() {
  if (MAINTENANCE_MODE) {
    return <MaintenancePage />;
  }

  return (
    <AppProviders>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  );
}

export default App;
