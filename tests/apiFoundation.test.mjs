import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const require = createRequire(path.join(projectRoot, 'package.json'));
const { createServer } = require('vite');

class MemoryTestStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

describe('CHOCOCANDY Phase 12.1 — Frontend API Foundation & Remediation', () => {
  let viteServer;
  let envModule;
  let apiModule;
  let servicesModule;

  before(async () => {
    viteServer = await createServer({
      root: projectRoot,
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'custom',
      logLevel: 'silent',
    });

    envModule = await viteServer.ssrLoadModule('/src/config/env.ts');
    apiModule = await viteServer.ssrLoadModule('/src/services/api/index.ts');
    servicesModule = await viteServer.ssrLoadModule('/src/services/index.ts');
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  it('validates API base URLs and rejects unexpected query strings or fragments', () => {
    envModule.resetFrontendEnvCache();
    const liveEnv = envModule.getFrontendEnv();
    assert.equal(liveEnv.apiBaseUrl, 'http://127.0.0.1:8000/api');
    assert.equal(liveEnv.apiTimeoutMs, 15000);

    const trimmedEnv = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: '  https://api.cocodly.test/api/// ',
      VITE_API_TIMEOUT_MS: '8000',
    });
    assert.equal(trimmedEnv.apiBaseUrl, 'https://api.cocodly.test/api');
    assert.equal(trimmedEnv.apiTimeoutMs, 8000);

    const rootPathEnv = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: 'https://api.cocodly.test/',
    });
    assert.equal(rootPathEnv.apiBaseUrl, 'https://api.cocodly.test');
    assert.equal(rootPathEnv.apiTimeoutMs, 15000);

    for (const invalidUrl of [
      '',
      '   ',
      '/relative-only',
      'ftp://127.0.0.1:8000/api',
      'http://127.0.0.1:8000/api?foo=bar',
      'http://127.0.0.1:8000/api#section',
      'http://127.0.0.1:8000/api?',
      'http://127.0.0.1:8000/api#',
    ]) {
      assert.throws(
        () => envModule.resolveFrontendEnv({ VITE_API_BASE_URL: invalidUrl }),
        /(Missing required environment variable VITE_API_BASE_URL|Invalid VITE_API_BASE_URL)/,
      );
    }

    assert.throws(
      () =>
        envModule.resolveFrontendEnv({
          VITE_API_BASE_URL: 'http://127.0.0.1:8000/api',
          VITE_API_TIMEOUT_MS: '0',
        }),
      /Invalid VITE_API_TIMEOUT_MS/,
    );
  });

  it('executes GET, POST, PUT, PATCH, DELETE requests and handles 204, text, and malformed JSON responses', async () => {
    const calls = [];
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api/',
      tokenStore: apiModule.createTokenStore(new MemoryTestStorage()),
      fetchFn: async (url, init) => {
        const headers = new Headers(init?.headers);
        calls.push({ url, method: init?.method, headers, body: init?.body });

        if (url.endsWith('/health/')) {
          return jsonResponse({ status: 'ok', application: 'CHOCOCANDY API' }, 200);
        }
        if (url.endsWith('/cart/items/')) {
          return jsonResponse({ id: 'item-1', quantity: 2 }, 201);
        }
        if (url.endsWith('/addresses/1/')) {
          return jsonResponse({ updated: init?.method }, 200);
        }
        if (url.endsWith('/cart/coupon/')) {
          return new Response(null, { status: 204 });
        }
        if (url.endsWith('/plain/')) {
          return new Response('pong', { status: 200, headers: { 'Content-Type': 'text/plain' } });
        }
        if (url.endsWith('/bad-json/')) {
          return new Response('{broken-json', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      },
    });

    const health = await client.get(apiModule.API_ENDPOINTS.health);
    assert.deepEqual(health, { status: 'ok', application: 'CHOCOCANDY API' });
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].headers.get('Content-Type'), null);

    const created = await client.post(apiModule.API_ENDPOINTS.cart.items, { product_id: 175, quantity: 2 });
    assert.deepEqual(created, { id: 'item-1', quantity: 2 });
    assert.equal(calls[1].headers.get('Content-Type'), 'application/json');

    assert.deepEqual(await client.put('/addresses/1/', { city: 'Bengaluru' }), { updated: 'PUT' });
    assert.deepEqual(await client.patch('/addresses/1/', { default: true }), { updated: 'PATCH' });
    assert.equal(await client.delete(apiModule.API_ENDPOINTS.cart.coupon), undefined);
    assert.equal(await client.get('/plain/'), 'pong');

    await assert.rejects(
      () => client.get('/bad-json/'),
      (err) => apiModule.isApiError(err) && err.code === 'PARSE_ERROR' && err.status === 200,
    );
  });

  it('serializes query parameters cleanly while skipping nullish values', async () => {
    let capturedUrl = '';
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: apiModule.createTokenStore(new MemoryTestStorage()),
      fetchFn: async (url) => {
        capturedUrl = url;
        return jsonResponse({ results: [], count: 0 });
      },
    });

    await client.get(apiModule.API_ENDPOINTS.products.list, {
      query: {
        category: 'scented-candles',
        page: 2,
        in_stock: true,
        ignoredUndefined: undefined,
        ignoredNull: null,
        tag: ['floral', 'gift'],
      },
    });

    const parsed = new URL(capturedUrl);
    assert.equal(parsed.origin + parsed.pathname, 'http://127.0.0.1:8000/api/products/');
    assert.equal(parsed.searchParams.get('category'), 'scented-candles');
    assert.equal(parsed.searchParams.get('page'), '2');
    assert.equal(parsed.searchParams.get('in_stock'), 'true');
    assert.equal(parsed.searchParams.has('ignoredUndefined'), false);
    assert.equal(parsed.searchParams.has('ignoredNull'), false);
    assert.deepEqual(parsed.searchParams.getAll('tag'), ['floral', 'gift']);
  });

  it('parses CHOCOCANDY error envelopes, DRF details, text fallbacks, and enforces /api path-prefix boundary', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    store.setTokens({ access: 'session-access', refresh: 'session-refresh' });

    const seenRequests = [];
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const headers = new Headers(init?.headers);
        seenRequests.push({ url, auth: headers.get('Authorization') });
        if (url.endsWith('/envelope/')) {
          return jsonResponse(
            {
              success: false,
              error: {
                code: 'validation_error',
                message: 'Request validation failed.',
                status_code: 400,
                details: { email: ['Enter a valid email address.'] },
              },
            },
            400,
          );
        }
        if (url.endsWith('/drf-detail/')) {
          return jsonResponse({ detail: 'Not found.' }, 404);
        }
        if (url.includes('/api-other/')) {
          return jsonResponse({ detail: 'Unauthorized' }, 401);
        }
        return new Response('Upstream bad gateway text', { status: 502, statusText: 'Bad Gateway' });
      },
    });

    await assert.rejects(
      () => client.post('/envelope/', { email: 'bad' }),
      (err) =>
        apiModule.isApiError(err) &&
        err.status === 400 &&
        err.code === 'validation_error' &&
        err.message === 'Request validation failed.',
    );

    await assert.rejects(
      () => client.get('/drf-detail/'),
      (err) => apiModule.isApiError(err) && err.status === 404 && err.message === 'Not found.',
    );

    await assert.rejects(
      () => client.get('/gateway-error/'),
      (err) => apiModule.isApiError(err) && err.status === 502 && err.message === 'Upstream bad gateway text',
    );

    // Sibling prefix "/api-other/" shares origin but is outside "/api": must not receive Bearer JWT or trigger refresh
    await assert.rejects(
      () => client.get('http://127.0.0.1:8000/api-other/auth/login/'),
      (err) => apiModule.isApiError(err) && err.status === 401,
    );
    const siblingCall = seenRequests.find((entry) => entry.url.includes('/api-other/'));
    assert.equal(siblingCall.auth, null);
    assert.deepEqual(store.getTokens(), { access: 'session-access', refresh: 'session-refresh' });
  });

  it('normalizes network failures, header timeouts, response-body timeouts, and pre/mid-flight caller aborts', async () => {
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      timeoutMs: 30,
      tokenStore: apiModule.createTokenStore(new MemoryTestStorage()),
      fetchFn: async (url, init) => {
        if (url.endsWith('/offline/')) {
          throw new TypeError('Failed to fetch');
        }
        if (url.endsWith('/slow-headers/')) {
          return new Promise((_resolve, reject) => {
            init.signal.addEventListener(
              'abort',
              () => reject(new DOMException('The operation was aborted', 'AbortError')),
              { once: true },
            );
          });
        }
        if (url.endsWith('/slow-body/')) {
          // Headers resolve immediately, but reading the response body hangs past timeout
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            headers: new Headers({ 'Content-Type': 'application/json' }),
            text: () => new Promise(() => {}),
          };
        }
        if (url.endsWith('/cancellable/')) {
          return new Promise((_resolve, reject) => {
            init.signal.addEventListener(
              'abort',
              () => reject(new DOMException('Caller aborted', 'AbortError')),
              { once: true },
            );
          });
        }
        throw new Error('Unexpected endpoint');
      },
    });

    await assert.rejects(
      () => client.get('/offline/'),
      (err) => apiModule.isApiError(err) && err.code === 'NETWORK_ERROR' && err.isNetworkError && !err.isTimeoutError,
    );

    await assert.rejects(
      () => client.get('/slow-headers/', { timeoutMs: 20 }),
      (err) => apiModule.isApiError(err) && err.code === 'TIMEOUT_ERROR' && err.isTimeoutError && !err.isNetworkError,
    );

    await assert.rejects(
      () => client.get('/slow-body/', { timeoutMs: 25 }),
      (err) => apiModule.isApiError(err) && err.code === 'TIMEOUT_ERROR' && err.isTimeoutError && err.status === null,
    );

    // Pre-aborted signal
    const preAborted = new AbortController();
    preAborted.abort();
    await assert.rejects(
      () => client.get('/cancellable/', { signal: preAborted.signal }),
      (err) => apiModule.isApiError(err) && err.code === 'ABORTED' && !err.isTimeoutError,
    );

    // Mid-flight caller cancellation distinct from internal timeout
    const midFlightAbort = new AbortController();
    setTimeout(() => midFlightAbort.abort(), 15);
    await assert.rejects(
      () => client.get('/cancellable/', { timeoutMs: 5000, signal: midFlightAbort.signal }),
      (err) => apiModule.isApiError(err) && err.code === 'ABORTED' && !err.isTimeoutError && err.status === null,
    );
  });

  it('respects custom Authorization headers without overwriting or triggering stored-token refresh', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    store.setTokens({ access: 'stored-jwt', refresh: 'stored-refresh' });

    const seen = [];
    let refreshCalls = 0;

    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const headers = new Headers(init?.headers);
        seen.push({ url, auth: headers.get('Authorization') });
        if (url.endsWith('/auth/token/refresh/')) {
          refreshCalls += 1;
          return jsonResponse({ access: 'should-not-happen', refresh: 'r2' });
        }
        if (url.endsWith('/custom-ok/')) {
          return jsonResponse({ ok: true });
        }
        if (url.endsWith('/custom-unauthorized/')) {
          return jsonResponse({ detail: 'Invalid custom credential' }, 401);
        }
        return jsonResponse({ ok: true });
      },
    });

    await client.get('/cart/');
    await client.get('/custom-ok/', { headers: { Authorization: 'Token custom-key-123' } });
    await client.get('/products/', { skipAuth: true });
    await client.get('https://cdn.external.example/data.json');

    await assert.rejects(
      () => client.get('/custom-unauthorized/', { headers: { authorization: 'Bearer custom-bad-jwt' } }),
      (err) => apiModule.isApiError(err) && err.status === 401,
    );

    assert.equal(seen[0].auth, 'Bearer stored-jwt');
    assert.equal(seen[1].auth, 'Token custom-key-123');
    assert.equal(seen[2].auth, null);
    assert.equal(seen[3].auth, null);
    assert.equal(seen[4].auth, 'Bearer custom-bad-jwt');
    assert.equal(refreshCalls, 0);
    assert.deepEqual(store.getTokens(), { access: 'stored-jwt', refresh: 'stored-refresh' });
  });

  it('preserves original POST payload and query parameters across 401 refresh and single retry', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    store.setTokens({ access: 'expired-access-1', refresh: 'valid-refresh-1' });

    const trace = [];
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const headers = new Headers(init?.headers);
        const auth = headers.get('Authorization');
        trace.push({ url, method: init?.method, auth, contentType: headers.get('Content-Type'), body: init?.body });

        if (url.endsWith('/auth/token/refresh/')) {
          assert.equal(auth, null);
          assert.deepEqual(JSON.parse(init.body), { refresh: 'valid-refresh-1' });
          return jsonResponse({ access: 'fresh-access-2', refresh: 'rotated-refresh-2' });
        }

        if (auth === 'Bearer expired-access-1') {
          return jsonResponse({ detail: 'Expired' }, 401);
        }
        return jsonResponse({ id: 'cart-item-99', quantity: 3 }, 201);
      },
    });

    const payload = { product_id: 42, quantity: 3 };
    const result = await client.post(apiModule.API_ENDPOINTS.cart.items, payload, {
      query: { store: 2 },
    });

    assert.deepEqual(result, { id: 'cart-item-99', quantity: 3 });
    assert.equal(trace.length, 3);
    assert.equal(trace[0].url, 'http://127.0.0.1:8000/api/cart/items/?store=2');
    assert.equal(trace[1].url, 'http://127.0.0.1:8000/api/auth/token/refresh/');
    assert.equal(trace[2].url, 'http://127.0.0.1:8000/api/cart/items/?store=2');
    assert.equal(trace[2].method, 'POST');
    assert.equal(trace[2].auth, 'Bearer fresh-access-2');
    assert.equal(trace[2].contentType, 'application/json');
    assert.deepEqual(JSON.parse(trace[2].body), payload);
    assert.deepEqual(store.getTokens(), { access: 'fresh-access-2', refresh: 'rotated-refresh-2' });
  });

  it('shares a single refresh lock across manual authTransport.refreshToken and automatic 401 retries', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    store.setTokens({ access: 'expired-access', refresh: 'refresh-1' });

    let refreshCount = 0;
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const auth = new Headers(init?.headers).get('Authorization');
        if (url.endsWith('/auth/token/refresh/')) {
          refreshCount += 1;
          await new Promise((resolve) => setTimeout(resolve, 25));
          assert.deepEqual(JSON.parse(init.body), { refresh: 'refresh-1' });
          return jsonResponse({ access: 'access-2', refresh: 'refresh-2' });
        }
        if (auth === 'Bearer expired-access') {
          return jsonResponse({ detail: 'Expired' }, 401);
        }
        assert.equal(auth, 'Bearer access-2');
        return jsonResponse({ email: 'user@example.com' });
      },
    });

    const auth = apiModule.createAuthTransport(() => client, store);

    // Launch manual refresh concurrently with an auto-refreshing 401 API request
    const [manualTokens, autoUser] = await Promise.all([
      auth.refreshToken(),
      auth.getCurrentUser(),
    ]);

    assert.equal(refreshCount, 1);
    assert.deepEqual(manualTokens, { access: 'access-2', refresh: 'refresh-2' });
    assert.deepEqual(autoUser, { email: 'user@example.com' });

    // Next concurrent wave of manual-only refresh calls also shares a single request using rotated refresh-2
    let batch2RefreshCount = 0;
    const store2 = apiModule.createTokenStore(new MemoryTestStorage());
    store2.setTokens({ access: 'a2', refresh: 'refresh-2' });
    const client2 = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store2,
      fetchFn: async (url, init) => {
        if (url.endsWith('/auth/token/refresh/')) {
          batch2RefreshCount += 1;
          await new Promise((resolve) => setTimeout(resolve, 20));
          assert.deepEqual(JSON.parse(init.body), { refresh: 'refresh-2' });
          return jsonResponse({ access: 'access-3', refresh: 'refresh-3' });
        }
        throw new Error(`Unexpected URL: ${url}`);
      },
    });
    const auth2 = apiModule.createAuthTransport(() => client2, store2);
    const manualResults = await Promise.all([
      auth2.refreshToken(),
      auth2.refreshToken(),
      auth2.refreshToken(),
    ]);
    assert.equal(batch2RefreshCount, 1);
    for (const pair of manualResults) {
      assert.deepEqual(pair, { access: 'access-3', refresh: 'refresh-3' });
    }
    assert.deepEqual(store2.getTokens(), { access: 'access-3', refresh: 'refresh-3' });
  });

  it('reuses latest rotated token for staggered 401 responses without triggering duplicate refreshes', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    store.setTokens({ access: 'stale-access', refresh: 'refresh-1' });

    let refreshCount = 0;
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const auth = new Headers(init?.headers).get('Authorization');
        if (url.endsWith('/auth/token/refresh/')) {
          refreshCount += 1;
          return jsonResponse({ access: 'fresh-access', refresh: 'refresh-2' });
        }
        if (url.endsWith('/staggered-slow/') && auth === 'Bearer stale-access') {
          // Delay 401 response until /fast/ has already refreshed and cleared activeRefreshPromise
          await new Promise((resolve) => setTimeout(resolve, 35));
          return jsonResponse({ detail: 'Expired' }, 401);
        }
        if (auth === 'Bearer stale-access') {
          return jsonResponse({ detail: 'Expired' }, 401);
        }
        assert.equal(auth, 'Bearer fresh-access');
        return jsonResponse({ path: new URL(url).pathname });
      },
    });

    const [fast, slow] = await Promise.all([
      client.get('/fast/'),
      client.get('/staggered-slow/'),
    ]);

    assert.equal(refreshCount, 1);
    assert.deepEqual(fast, { path: '/api/fast/' });
    assert.deepEqual(slow, { path: '/api/staggered-slow/' });
  });

  it('handles concurrent refresh failures cleanly and prevents recursive refresh on auth endpoints', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    store.setTokens({ access: 'expired', refresh: 'blacklisted-refresh' });

    let authFailureCount = 0;
    let refreshCount = 0;

    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      onAuthFailure: () => {
        authFailureCount += 1;
      },
      fetchFn: async (url) => {
        if (url.endsWith('/auth/token/refresh/')) {
          refreshCount += 1;
          await new Promise((resolve) => setTimeout(resolve, 20));
          return jsonResponse(
            {
              success: false,
              error: { code: 'token_not_valid', message: 'Token blacklisted', status_code: 401 },
            },
            401,
          );
        }
        return jsonResponse({ detail: 'Unauthorized' }, 401);
      },
    });

    const auth = apiModule.createAuthTransport(() => client, store);
    const settled = await Promise.allSettled([
      client.get('/cart/'),
      client.get('/wishlist/'),
      auth.refreshToken(),
    ]);

    assert.equal(refreshCount, 1);
    assert.equal(authFailureCount, 1);
    assert.equal(store.getTokens(), null);
    for (const outcome of settled) {
      assert.equal(outcome.status, 'rejected');
      assert.equal(apiModule.isApiError(outcome.reason), true);
      assert.equal(outcome.reason.status, 401);
    }

    // Direct 401 on refresh, login, register, or skipAuthRefresh never triggers recursive refresh
    store.setTokens({ access: 'a1', refresh: 'r1' });
    const countBeforeNoRefresh = refreshCount;
    let directRefreshEndpointHits = 0;

    const noRecurseClient = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url) => {
        if (url.endsWith('/auth/token/refresh/')) {
          directRefreshEndpointHits += 1;
        }
        return jsonResponse({ detail: 'Unauthorized' }, 401);
      },
    });

    await assert.rejects(() =>
      noRecurseClient.post(apiModule.API_ENDPOINTS.auth.tokenRefresh, { refresh: 'bad' }),
    );
    assert.equal(directRefreshEndpointHits, 1);

    await assert.rejects(() => noRecurseClient.post(apiModule.API_ENDPOINTS.auth.register, {}));
    await assert.rejects(() => noRecurseClient.get('/orders/', { skipAuthRefresh: true }));
    assert.equal(directRefreshEndpointHits, 1);
    assert.equal(refreshCount, countBeforeNoRefresh);
    assert.deepEqual(store.getTokens(), { access: 'a1', refresh: 'r1' });
  });

  it('preserves valid tokens on transient NETWORK_ERROR and TIMEOUT_ERROR during refresh, but clears on malformed refresh responses', async () => {
    const initialPair = { access: 'valid-or-stale', refresh: 'still-valid-refresh' };

    // 1. Network error during refresh preserves tokens
    const netStore = apiModule.createTokenStore(new MemoryTestStorage());
    netStore.setTokens(initialPair);
    let netAuthFailures = 0;
    const netClient = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: netStore,
      onAuthFailure: () => {
        netAuthFailures += 1;
      },
      fetchFn: async (url) => {
        if (url.endsWith('/auth/token/refresh/')) {
          throw new TypeError('Temporary network offline');
        }
        return jsonResponse({ detail: 'Expired' }, 401);
      },
    });

    await assert.rejects(
      () => netClient.get('/cart/'),
      (err) => apiModule.isApiError(err) && err.code === 'NETWORK_ERROR',
    );
    await assert.rejects(
      () => apiModule.createAuthTransport(() => netClient, netStore).refreshToken(),
      (err) => apiModule.isApiError(err) && err.code === 'NETWORK_ERROR',
    );
    assert.equal(netAuthFailures, 0);
    assert.deepEqual(netStore.getTokens(), initialPair);

    // 2. Timeout during refresh preserves tokens
    const timeStore = apiModule.createTokenStore(new MemoryTestStorage());
    timeStore.setTokens(initialPair);
    let timeoutAuthFailures = 0;
    const timeoutClient = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      timeoutMs: 25,
      tokenStore: timeStore,
      onAuthFailure: () => {
        timeoutAuthFailures += 1;
      },
      fetchFn: async (url, init) => {
        if (url.endsWith('/auth/token/refresh/')) {
          return new Promise((_resolve, reject) => {
            init.signal.addEventListener(
              'abort',
              () => reject(new DOMException('Aborted', 'AbortError')),
              { once: true },
            );
          });
        }
        return jsonResponse({ detail: 'Expired' }, 401);
      },
    });

    await assert.rejects(
      () => timeoutClient.get('/cart/'),
      (err) => apiModule.isApiError(err) && err.code === 'TIMEOUT_ERROR',
    );
    assert.equal(timeoutAuthFailures, 0);
    assert.deepEqual(timeStore.getTokens(), initialPair);

    // 3. Malformed refresh payloads clear both stored tokens
    for (const badResponseFactory of [
      () => new Response('{not-valid-json', { status: 200, headers: { 'Content-Type': 'application/json' } }),
      () => jsonResponse({}),
      () => jsonResponse({ access: '   ' }),
      () => jsonResponse({ access: 'valid-access', refresh: '' }),
    ]) {
      const malStore = apiModule.createTokenStore(new MemoryTestStorage());
      malStore.setTokens(initialPair);
      let malFailures = 0;
      const malClient = apiModule.createApiClient({
        baseUrl: 'http://127.0.0.1:8000/api',
        tokenStore: malStore,
        onAuthFailure: () => {
          malFailures += 1;
        },
        fetchFn: async (url) => {
          if (url.endsWith('/auth/token/refresh/')) {
            return badResponseFactory();
          }
          return jsonResponse({ detail: 'Expired' }, 401);
        },
      });

      await assert.rejects(() => malClient.get('/cart/'), (err) => apiModule.isApiError(err));
      assert.equal(malFailures, 1);
      assert.equal(malStore.getTokens(), null);
    }
  });

  it('refreshes once before blacklisting rotated refresh token on expired-access logout and always clears local credentials', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    store.setTokens({ access: 'expired-access', refresh: 'refresh-1' });

    const trace = [];
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const headers = new Headers(init?.headers);
        const auth = headers.get('Authorization');
        const parsedBody = init?.body ? JSON.parse(init.body) : null;
        trace.push({ url, auth, body: parsedBody });

        if (url.endsWith('/auth/logout/')) {
          if (auth === 'Bearer expired-access') {
            return jsonResponse({ detail: 'Token expired' }, 401);
          }
          assert.equal(auth, 'Bearer fresh-access-2');
          assert.deepEqual(parsedBody, { refresh: 'rotated-refresh-2' });
          return jsonResponse({ message: 'Logout successful.' }, 200);
        }

        if (url.endsWith('/auth/token/refresh/')) {
          assert.deepEqual(parsedBody, { refresh: 'refresh-1' });
          return jsonResponse({ access: 'fresh-access-2', refresh: 'rotated-refresh-2' });
        }

        throw new Error(`Unexpected URL: ${url}`);
      },
    });

    const auth = apiModule.createAuthTransport(() => client, store);
    await auth.logout();

    assert.equal(store.getTokens(), null);
    assert.equal(trace.length, 3);
    assert.equal(trace[0].url, 'http://127.0.0.1:8000/api/auth/logout/');
    assert.equal(trace[1].url, 'http://127.0.0.1:8000/api/auth/token/refresh/');
    assert.equal(trace[2].url, 'http://127.0.0.1:8000/api/auth/logout/');
    assert.equal(trace[2].auth, 'Bearer fresh-access-2');
    assert.deepEqual(trace[2].body, { refresh: 'rotated-refresh-2' });

    // Network failure during logout still terminates local session without throwing or looping
    const offlineStore = apiModule.createTokenStore(new MemoryTestStorage());
    offlineStore.setTokens({ access: 'a', refresh: 'r' });
    let offlineCalls = 0;
    const offlineClient = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: offlineStore,
      fetchFn: async () => {
        offlineCalls += 1;
        throw new TypeError('Server unreachable');
      },
    });
    await apiModule.createAuthTransport(() => offlineClient, offlineStore).logout();
    assert.equal(offlineCalls, 1);
    assert.equal(offlineStore.getTokens(), null);
  });

  it('strips explicit Content-Type headers for FormData uploads while preserving other headers', async () => {
    let seenHeaders = null;
    let seenBody = null;

    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: apiModule.createTokenStore(new MemoryTestStorage()),
      fetchFn: async (_url, init) => {
        seenHeaders = new Headers(init?.headers);
        seenBody = init?.body;
        return jsonResponse({ uploaded: true });
      },
    });

    const formData = new FormData();
    formData.append('label', 'avatar');
    formData.append('file', new Blob(['hello-cocodly'], { type: 'text/plain' }), 'avatar.txt');

    const res = await client.post('/auth/me/', formData, {
      headers: {
        'Content-Type': 'application/json',
        'X-Upload-Source': 'profile-settings',
      },
    });
    assert.deepEqual(res, { uploaded: true });
    assert.equal(seenBody instanceof FormData, true);
    assert.equal(seenHeaders.has('Content-Type'), false);
    assert.equal(seenHeaders.get('Accept'), 'application/json');
    assert.equal(seenHeaders.get('X-Upload-Source'), 'profile-settings');
  });

  it('supports authTransport login/register/profile helpers and preserves legacy mock service exports', async () => {
    const store = apiModule.createTokenStore(new MemoryTestStorage());
    const calls = [];
    const client = apiModule.createApiClient({
      baseUrl: 'http://127.0.0.1:8000/api',
      tokenStore: store,
      fetchFn: async (url, init) => {
        const headers = new Headers(init?.headers);
        calls.push({ url, auth: headers.get('Authorization') });
        if (url.endsWith('/auth/register/')) {
          return jsonResponse(
            {
              message: 'Registration successful.',
              user: { id: 8, email: 'new@example.com' },
              tokens: { access: 'reg-access', refresh: 'reg-refresh' },
            },
            201,
          );
        }
        if (url.endsWith('/auth/login/')) {
          return jsonResponse({
            message: 'Login successful.',
            user: { id: 7, email: 'customer@example.com' },
            tokens: { access: 'jwt-access-1', refresh: 'jwt-refresh-1' },
          });
        }
        if (url.endsWith('/auth/me/')) {
          return jsonResponse({ id: 7, email: 'customer@example.com' });
        }
        if (url.endsWith('/auth/logout/')) {
          return jsonResponse({ message: 'Logout successful.' });
        }
        throw new Error(`Unexpected auth URL: ${url}`);
      },
    });

    const auth = apiModule.createAuthTransport(() => client, store);
    await auth.register({
      first_name: 'Asha',
      last_name: 'Rao',
      email: 'new@example.com',
      phone_number: '+919876543210',
      password: 'SecretPassword123!',
      password_confirm: 'SecretPassword123!',
    });
    assert.deepEqual(store.getTokens(), { access: 'reg-access', refresh: 'reg-refresh' });

    const loginRes = await auth.login({ email: 'customer@example.com', password: 'SecretPassword123!' });
    assert.equal(loginRes.user.email, 'customer@example.com');
    assert.deepEqual(store.getTokens(), { access: 'jwt-access-1', refresh: 'jwt-refresh-1' });
    assert.equal(calls[0].auth, null);
    assert.equal(calls[1].auth, null);

    const me = await auth.getCurrentUser();
    assert.equal(me.email, 'customer@example.com');
    assert.equal(calls[2].auth, 'Bearer jwt-access-1');

    await auth.logout();
    assert.equal(store.getTokens(), null);

    // Ensure legacy mock services remain intact alongside the new API exports
    assert.equal(typeof servicesModule.authService.login, 'function');
    assert.equal(typeof servicesModule.cartService.addToCart, 'function');
    assert.equal(typeof servicesModule.productService.getAllProducts, 'function');
    assert.equal(typeof servicesModule.storeService.selectStore, 'function');
    assert.equal(typeof servicesModule.wishlistService.toggleWishlist, 'function');
    assert.equal(typeof servicesModule.apiClient.get, 'function');
  });
});
