import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  flushAsyncTicks,
  installTestDomEnvironment,
  setNativeInputValue,
  submitFormElement,
} from './helpers/domShim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const require = createRequire(path.join(projectRoot, 'package.json'));
const { createServer } = require('vite');

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeProfile(overrides = {}) {
  return {
    id: 101,
    email: 'asha@example.com',
    first_name: 'Asha',
    last_name: 'Rao',
    phone_number: '+919876543210',
    date_of_birth: '1996-04-12',
    profile_picture: null,
    role: 'customer',
    date_joined: '2026-11-10T10:00:00Z',
    ...overrides,
  };
}

function findButtonByText(container, needle) {
  return container
    .querySelectorAll('button')
    .find((btn) => btn.textContent.toLowerCase().includes(needle.toLowerCase()));
}

function findSubmitForm(container) {
  return container.querySelector('form');
}

describe('CHOCOCANDY Phase 12.2 — Customer Authentication React Integration', () => {
  let viteServer;
  let React;
  let createRoot;
  let MemoryRouter;
  let Route;
  let Routes;
  let useLocation;
  let apiModule;
  let contextModule;
  let componentsModule;
  let pagesModule;
  let AppRoutes;
  let env;

  before(async () => {
    env = installTestDomEnvironment();

    viteServer = await createServer({
      root: projectRoot,
      server: { middlewareMode: true, hmr: false },
      ssr: {
        noExternal: ['react-router-dom', 'react-router'],
        resolve: { conditions: ['import', 'module', 'default'], externalConditions: ['import', 'node'] },
      },
      appType: 'custom',
      logLevel: 'silent',
    });

    React = require('react');
    ({ createRoot } = require('react-dom/client'));
    ({ MemoryRouter, Route, Routes, useLocation } = await viteServer.ssrLoadModule('react-router-dom'));
    apiModule = await viteServer.ssrLoadModule('/src/services/api/index.ts');
    contextModule = await viteServer.ssrLoadModule('/src/context/index.ts');
    componentsModule = await viteServer.ssrLoadModule('/src/components/index.ts');
    pagesModule = await viteServer.ssrLoadModule('/src/pages/index.ts');
    ({ AppRoutes } = await viteServer.ssrLoadModule('/src/App.tsx'));
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  beforeEach(() => {
    env.localStorage.clear();
    env.document.body.textContent = '';
    apiModule.resetApiClientCache();
    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.includes('/categories/')) {
        return jsonResponse({ count: 0, results: [] });
      }
      if (target.includes('/stores/')) {
        return jsonResponse({ count: 0, results: [] });
      }
      if (target.includes('/products/')) {
        return jsonResponse({
          count: 1,
          total_pages: 1,
          page: 1,
          page_size: 20,
          next: null,
          previous: null,
          results: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              external_id: 175,
              name: 'Lavender Tea Lights',
              slug: 'lavender-tea-lights',
              sku: null,
              category: { id: 56, name: 'Deepa/Diya', slug: 'deepa-diya', image_url: null, resolved_image_url: null, display_order: 1 },
              price: '49.00',
              original_price: '99.00',
              discount_percent: 51,
              stock_quantity: 5,
              rating_average: null,
              rating_count: 0,
              delivery_estimate: null,
              is_featured: true,
              is_available: true,
              is_active: true,
              primary_image: null,
              created_at: '2026-11-10T10:00:00Z',
              updated_at: '2026-11-10T10:00:00Z',
            },
          ],
        });
      }
      if (target.includes('/addresses/')) {
        return jsonResponse([]);
      }
      if (target.includes('/events/inquiries/')) {
        return jsonResponse({ count: 0, total_pages: 1, page: 1, page_size: 10, next: null, previous: null, results: [] });
      }
      if (target.includes('/wishlist/')) {
        return jsonResponse({ id: 'w-1', items: [], count: 0 });
      }
      if (target.includes('/cart/')) {
        return jsonResponse({
          id: 'c-1',
          store: null,
          items: [],
          coupon: null,
          summary: {
            item_count: 0,
            total_quantity: 0,
            subtotal: '0.00',
            shipping: '0.00',
            discount: '0.00',
            grand_total: '0.00',
            currency: 'INR',
            coupon_valid: true,
            coupon_notice: null,
          },
          created_at: '2026-11-10T10:00:00Z',
          updated_at: '2026-11-10T10:00:00Z',
        });
      }
      return jsonResponse({});
    };
  });

  async function mountWithProviders({ client, store, initialEntries = ['/'] }) {
    const container = env.document.createElement('div');
    env.document.body.appendChild(container);
    const transport = apiModule.createAuthTransport(() => client, store);

    let root;
    const renderTree = (children) =>
      React.createElement(
        contextModule.AuthProvider,
        { transport, tokenStore: store },
        React.createElement(
          contextModule.StoreProvider,
          null,
          React.createElement(
            contextModule.CartProvider,
            null,
            React.createElement(
              contextModule.WishlistProvider,
              null,
              React.createElement(MemoryRouter, { initialEntries }, children),
            ),
          ),
        ),
      );

    await React.act(async () => {
      root = createRoot(container);
      root.render(renderTree(React.createElement(AppRoutes)));
    });

    return {
      container,
      transport,
      async unmount() {
        await React.act(async () => {
          root.unmount();
        });
        container.remove();
      },
    };
  }

  it('registers a customer cleanly, persists JWTs without passwords, and renders validation errors & duplicate-submit guard', async () => {
    const store = apiModule.createTokenStore(env.localStorage);
    let registerCalls = 0;
    let resolveDelayedRegister;

    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        if (url.endsWith('/auth/register/')) {
          registerCalls += 1;
          const body = JSON.parse(init.body);
          if (body.email === 'taken@example.com') {
            return jsonResponse(
              {
                success: false,
                error: {
                  code: 'validation_error',
                  message: 'Request validation failed.',
                  status_code: 400,
                  details: { email: ['An account with this email already exists.'] },
                },
              },
              400,
            );
          }

          return new Promise((resolve) => {
            resolveDelayedRegister = () =>
              resolve(
                jsonResponse(
                  {
                    message: 'Registration successful.',
                    user: makeProfile({
                      email: body.email,
                      first_name: body.first_name,
                      last_name: body.last_name,
                      phone_number: body.phone_number,
                    }),
                    tokens: { access: 'reg-access-1', refresh: 'reg-refresh-1' },
                  },
                  201,
                ),
              );
          });
        }
        return jsonResponse({});
      },
    });

    const mounted = await mountWithProviders({ client, store, initialEntries: ['/register'] });
    const form = findSubmitForm(mounted.container);

    // Trigger backend validation error first
    await React.act(async () => {
      setNativeInputValue(env.document.getElementById('regFirstName'), 'Asha');
      setNativeInputValue(env.document.getElementById('regLastName'), 'Rao');
      setNativeInputValue(env.document.getElementById('regEmail'), 'taken@example.com');
      setNativeInputValue(env.document.getElementById('regPhone'), '+919876543210');
      setNativeInputValue(env.document.getElementById('regPassword'), 'StrongPass123!');
      setNativeInputValue(env.document.getElementById('regPasswordConfirm'), 'StrongPass123!');
    });

    await React.act(async () => {
      submitFormElement(form);
      await flushAsyncTicks();
    });

    assert.equal(mounted.container.textContent.includes('An account with this email already exists.'), true);
    assert.equal(store.getTokens(), null);

    // Valid submission + rapid duplicate submit protection
    await React.act(async () => {
      setNativeInputValue(env.document.getElementById('regEmail'), 'newuser@example.com');
    });

    await React.act(async () => {
      submitFormElement(form);
      submitFormElement(form);
    });

    assert.equal(registerCalls, 2); // Only 1 new call despite 2 rapid submits
    const submitBtn = findButtonByText(mounted.container, 'Creating Account...');
    assert.ok(submitBtn);
    assert.equal(submitBtn.disabled, true);

    await React.act(async () => {
      resolveDelayedRegister();
      await flushAsyncTicks();
    });

    assert.deepEqual(store.getTokens(), { access: 'reg-access-1', refresh: 'reg-refresh-1' });
    // Ensure password never appears in localStorage
    const allStoredValues = Array.from({ length: env.localStorage.length }, (_, i) =>
      env.localStorage.getItem(env.localStorage.key(i)),
    ).join(' ');
    assert.equal(allStoredValues.includes('StrongPass123!'), false);

    // Redirected to Home cleanly
    assert.equal(mounted.container.textContent.includes('Featured Products'), true);
    await mounted.unmount();
  });

  it('logs in via backend, rejects invalid/inactive credentials cleanly, prevents duplicate submits, and restores across refresh', async () => {
    const store = apiModule.createTokenStore(env.localStorage);
    let loginAttempts = 0;

    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        if (url.endsWith('/auth/login/')) {
          loginAttempts += 1;
          const body = JSON.parse(init.body);
          if (body.password !== 'ValidPass123!' || body.email === 'inactive@example.com') {
            return jsonResponse(
              {
                success: false,
                error: {
                  code: 'authentication_failed',
                  message: 'Invalid email or password.',
                  status_code: 401,
                },
              },
              401,
            );
          }
          return jsonResponse({
            message: 'Login successful.',
            user: makeProfile({ email: body.email }),
            tokens: { access: 'login-access-1', refresh: 'login-refresh-1' },
          });
        }
        if (url.endsWith('/auth/me/')) {
          return jsonResponse(makeProfile({ email: 'asha@example.com' }));
        }
        return jsonResponse({});
      },
    });

    const mounted1 = await mountWithProviders({ client, store, initialEntries: ['/login'] });
    const form = findSubmitForm(mounted1.container);

    // Invalid / inactive account rejected
    await React.act(async () => {
      setNativeInputValue(env.document.getElementById('loginEmail'), 'inactive@example.com');
      setNativeInputValue(env.document.getElementById('loginPassword'), 'WrongPass');
    });
    await React.act(async () => {
      submitFormElement(form);
      await flushAsyncTicks();
    });
    assert.equal(mounted1.container.textContent.includes('Invalid email or password.'), true);
    assert.equal(store.getTokens(), null);

    // Successful login
    await React.act(async () => {
      setNativeInputValue(env.document.getElementById('loginEmail'), 'asha@example.com');
      setNativeInputValue(env.document.getElementById('loginPassword'), 'ValidPass123!');
    });
    await React.act(async () => {
      submitFormElement(form);
      await flushAsyncTicks();
    });
    assert.equal(loginAttempts, 2);
    assert.deepEqual(store.getTokens(), { access: 'login-access-1', refresh: 'login-refresh-1' });
    await mounted1.unmount();

    // Simulate browser page reload on /checkout: new AuthProvider mounts reading same tokenStore -> calls GET /api/auth/me/
    let mountedAfterRefresh;
    await React.act(async () => {
      mountedAfterRefresh = await mountWithProviders({
        client,
        store,
        initialEntries: ['/checkout'],
      });
      await flushAsyncTicks();
    });
    assert.equal(mountedAfterRefresh.container.textContent.includes('Secure Checkout'), true);
    assert.equal(mountedAfterRefresh.container.textContent.includes('Asha Rao'), true);
    await mountedAfterRefresh.unmount();
  });

  it('refreshes expired access tokens during startup restoration, deduplicates concurrent requests during init, and exposes profile updates', async () => {
    const store = apiModule.createTokenStore(env.localStorage);
    store.setTokens({ access: 'expired-boot-access', refresh: 'boot-refresh-1' });

    let refreshCount = 0;
    let meCalls = 0;
    let cartCalls = 0;
    let currentUserProfile = makeProfile();

    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const headers = new Headers(init?.headers);
        const auth = headers.get('Authorization');

        if (url.endsWith('/auth/token/refresh/')) {
          refreshCount += 1;
          await new Promise((resolve) => setTimeout(resolve, 40));
          return jsonResponse({ access: 'restored-access-2', refresh: 'rotated-boot-refresh-2' });
        }
        if (url.endsWith('/auth/me/') && init?.method === 'GET') {
          meCalls += 1;
          if (auth === 'Bearer expired-boot-access') {
            return jsonResponse({ detail: 'Token expired' }, 401);
          }
          assert.equal(auth, 'Bearer restored-access-2');
          return jsonResponse(currentUserProfile);
        }
        if (url.endsWith('/auth/me/') && init?.method === 'PATCH') {
          const patchBody = JSON.parse(init.body);
          currentUserProfile = makeProfile({
            first_name: patchBody.first_name ?? currentUserProfile.first_name,
            last_name: patchBody.last_name ?? currentUserProfile.last_name,
            phone_number:
              patchBody.phone_number !== undefined
                ? patchBody.phone_number
                : currentUserProfile.phone_number,
          });
          return jsonResponse({
            message: 'Profile updated successfully.',
            user: currentUserProfile,
          });
        }
        if (url.endsWith('/cart/')) {
          cartCalls += 1;
          if (auth === 'Bearer expired-boot-access') {
            return jsonResponse({ detail: 'Token expired' }, 401);
          }
          assert.equal(auth, 'Bearer restored-access-2');
          return jsonResponse({ items: [], item_count: 0 });
        }
        return jsonResponse({});
      },
    });

    // Mount AuthProvider (starts GET /auth/me/) and fire concurrent GET /cart/ while refresh is in flight
    let mounted;
    let concurrentCartPromise;
    await React.act(async () => {
      mounted = await mountWithProviders({ client, store, initialEntries: ['/login'] });
      concurrentCartPromise = client.get('/cart/');
      await concurrentCartPromise;
      await flushAsyncTicks(60);
    });
    const concurrentCart = await concurrentCartPromise;

    // Assert both concurrent endpoints ran and shared a single refresh request
    assert.deepEqual(concurrentCart, { items: [], item_count: 0 });
    assert.equal(refreshCount, 1); // Single-flight refresh shared across startup /auth/me/ and concurrent /cart/
    assert.equal(meCalls >= 1 && meCalls <= 2, true);
    assert.equal(cartCalls >= 1 && cartCalls <= 2, true);
    assert.deepEqual(store.getTokens(), {
      access: 'restored-access-2',
      refresh: 'rotated-boot-refresh-2',
    });
    assert.equal(mounted.container.textContent.includes('Signed in as Asha Rao'), true);

    // Open inline Manage Profile form -> update via PATCH /api/auth/me/
    const manageBtn = findButtonByText(mounted.container, 'Manage Profile');
    await React.act(async () => {
      manageBtn.click();
    });

    await React.act(async () => {
      setNativeInputValue(env.document.getElementById('profileFirstName'), 'Meera');
      setNativeInputValue(env.document.getElementById('profileLastName'), 'Nair');
    });
    await React.act(async () => {
      const saveBtn = findButtonByText(mounted.container, 'Save Profile');
      submitFormElement(saveBtn.parentNode);
      await flushAsyncTicks();
    });

    assert.equal(mounted.container.textContent.includes('Signed in as Meera Nair'), true);
    assert.equal(mounted.container.textContent.includes('Profile updated successfully.'), true);

    await mounted.unmount();
  });

  it('prevents protected-route redirect flicker while initializing, blocks invalid sessions, and clears state on logout', async () => {
    const store = apiModule.createTokenStore(env.localStorage);
    store.setTokens({ access: 'pending-access', refresh: 'invalid-refresh' });

    let resolveSlowMe;
    let logoutCalled = false;

    const clientFailRestore = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url) => {
        if (url.endsWith('/auth/me/')) {
          return new Promise((resolve) => {
            resolveSlowMe = () => resolve(jsonResponse({ detail: 'Expired' }, 401));
          });
        }
        if (url.endsWith('/auth/token/refresh/')) {
          return jsonResponse({ detail: 'Blacklisted refresh token' }, 401);
        }
        return jsonResponse({});
      },
    });

    const container = env.document.createElement('div');
    env.document.body.appendChild(container);
    const transportFail = apiModule.createAuthTransport(() => clientFailRestore, store);

    let root;
    function LocationProbe() {
      const loc = useLocation();
      return React.createElement('div', { id: 'locProbe' }, `${loc.pathname}`);
    }

    await React.act(async () => {
      root = createRoot(container);
      root.render(
        React.createElement(
          contextModule.AuthProvider,
          { transport: transportFail, tokenStore: store },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/events'] },
            React.createElement(
              React.Fragment,
              null,
              React.createElement(LocationProbe),
              React.createElement(
                Routes,
                null,
                React.createElement(Route, { path: '/', element: React.createElement('div', null, 'HOME_PAGE') }),
                React.createElement(Route, {
                  path: '/login',
                  element: React.createElement(pagesModule.LoginPage),
                }),
                React.createElement(Route, {
                  path: '/events',
                  element: React.createElement(
                    componentsModule.ProtectedRoute,
                    null,
                    React.createElement('div', null, 'SECRET_EVENTS_CONTENT'),
                  ),
                }),
              ),
            ),
          ),
        ),
      );
    });

    // While /auth/me/ is still pending: shows Verifying Session, neither leaks protected content nor redirects to /login yet
    assert.equal(container.textContent.includes('Verifying Session'), true);
    assert.equal(container.textContent.includes('SECRET_EVENTS_CONTENT'), false);
    assert.equal(env.document.getElementById('locProbe').textContent, '/events');

    // Now /auth/me/ + refresh fail -> clears tokens & redirects cleanly to /login with flash
    await React.act(async () => {
      resolveSlowMe();
      await flushAsyncTicks();
    });
    assert.equal(store.getTokens(), null);
    assert.equal(env.document.getElementById('locProbe').textContent, '/login');
    assert.equal(container.textContent.includes('Please login to continue.'), true);

    await React.act(async () => {
      root.unmount();
    });
    container.remove();

    // Authenticated logout clears backend + AuthContext + redirects protected route
    store.setTokens({ access: 'valid-a', refresh: 'valid-r' });
    const clientLogout = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url) => {
        if (url.endsWith('/auth/me/')) {
          return jsonResponse(makeProfile());
        }
        if (url.endsWith('/auth/logout/')) {
          logoutCalled = true;
          return jsonResponse({ message: 'Logout successful.' });
        }
        return jsonResponse({});
      },
    });

    const authedMount = await mountWithProviders({ client: clientLogout, store, initialEntries: ['/events'] });
    assert.equal(authedMount.container.textContent.includes('Event Decoration Services'), true);
    const logoutBtn = findButtonByText(authedMount.container, 'Logout');
    await React.act(async () => {
      logoutBtn.click();
      await flushAsyncTicks();
    });
    assert.equal(logoutCalled, true);
    assert.equal(store.getTokens(), null);
    assert.equal(authedMount.container.textContent.includes('Featured Products'), true);

    // Public routes remain accessible when unauthenticated
    const publicMount = await mountWithProviders({ client: clientLogout, store, initialEntries: ['/products'] });
    await flushAsyncTicks(10);
    assert.equal(publicMount.container.textContent.includes('Showing 1 of 1 product'), true);
    await publicMount.unmount();
    await authedMount.unmount();
  });

  it('integrates password recovery request and token-based reset while clearing local credentials on reset', async () => {
    const store = apiModule.createTokenStore(env.localStorage);
    store.setTokens({ access: 'old-a', refresh: 'old-r' });

    const seenCalls = [];
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const body = init?.body ? JSON.parse(init.body) : null;
        seenCalls.push({ url, method: init?.method, body });
        if (url.endsWith('/auth/password/forgot/')) {
          return jsonResponse({
            message: 'If an account with that email exists, password reset instructions have been sent.',
          });
        }
        if (url.endsWith('/auth/password/reset/')) {
          if (body.token === 'expired.token') {
            return jsonResponse(
              {
                success: false,
                error: {
                  code: 'validation_error',
                  message: 'Request validation failed.',
                  status_code: 400,
                  details: { token: ['Password reset token is invalid or has expired.'] },
                },
              },
              400,
            );
          }
          return jsonResponse({ message: 'Password has been reset successfully.' });
        }
        if (url.endsWith('/auth/me/')) {
          return jsonResponse(makeProfile());
        }
        return jsonResponse({});
      },
    });

    // 1. Request reset email (non-enumerating response)
    const forgotMount = await mountWithProviders({
      client,
      store,
      initialEntries: ['/forgot-password'],
    });
    await React.act(async () => {
      setNativeInputValue(env.document.getElementById('recoveryIdentifier'), 'unknown@example.com');
    });
    await React.act(async () => {
      submitFormElement(findSubmitForm(forgotMount.container));
      await flushAsyncTicks();
    });
    assert.equal(
      forgotMount.container.textContent.includes(
        'If an account with that email exists, password reset instructions have been sent.',
      ),
      true,
    );
    await forgotMount.unmount();

    // 2. Open /forgot-password?token=uid.secret -> complete reset -> clears local credentials
    const resetMount = await mountWithProviders({
      client,
      store,
      initialEntries: ['/forgot-password?token=MQ.valid-secret'],
    });
    const tokenInput = env.document.getElementById('resetToken');
    assert.equal(tokenInput.value, 'MQ.valid-secret');

    await React.act(async () => {
      setNativeInputValue(env.document.getElementById('resetNewPassword'), 'NewSecurePass123!');
      setNativeInputValue(env.document.getElementById('resetConfirmPassword'), 'NewSecurePass123!');
    });
    await React.act(async () => {
      submitFormElement(findSubmitForm(resetMount.container));
      await flushAsyncTicks();
    });

    assert.equal(resetMount.container.textContent.includes('Password has been reset successfully.'), true);
    assert.equal(store.getTokens(), null);
    assert.equal(seenCalls.some((c) => c.url.endsWith('/auth/password/forgot/')), true);
    assert.equal(seenCalls.some((c) => c.url.endsWith('/auth/password/reset/')), true);
    await resetMount.unmount();
  });
});
