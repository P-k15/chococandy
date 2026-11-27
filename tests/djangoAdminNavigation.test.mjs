import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  flushAsyncTicks,
  installTestDomEnvironment,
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

describe('CHOCOCANDY Admin Panel — Django Admin Navigation & Security', () => {
  let viteServer;
  let env;
  let React;
  let createRoot;
  let MemoryRouter;
  let envModule;
  let pagesModule;
  let contextModule;
  let apiModule;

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
    ({ MemoryRouter } = await viteServer.ssrLoadModule('react-router-dom'));

    envModule = await viteServer.ssrLoadModule('/src/config/env.ts');
    pagesModule = await viteServer.ssrLoadModule('/src/pages/AdminOverviewPage.tsx');
    contextModule = await viteServer.ssrLoadModule('/src/context/index.ts');
    apiModule = await viteServer.ssrLoadModule('/src/services/api/index.ts');
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  beforeEach(() => {
    env.document.body.innerHTML = '';
    apiModule.tokenStore.clearTokens();
    apiModule.resetApiClientCache();
    envModule.resetFrontendEnvCache();
  });

  // -------------------------------------------------------------------------
  // 1. Environment URL Resolution Tests
  // -------------------------------------------------------------------------
  it('resolves default Django Admin URL derived from apiBaseUrl when VITE_DJANGO_ADMIN_URL is omitted', () => {
    const config = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: 'http://127.0.0.1:8000/api',
    });
    assert.equal(config.djangoAdminUrl, 'http://127.0.0.1:8000/admin/');
  });

  it('normalizes custom VITE_DJANGO_ADMIN_URL and ensures trailing slash', () => {
    const config = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: 'https://api.chococandy.com/api',
      VITE_DJANGO_ADMIN_URL: 'https://admin.chococandy.com',
    });
    assert.equal(config.djangoAdminUrl, 'https://admin.chococandy.com/');
  });

  it('resolves relative VITE_DJANGO_ADMIN_URL path against apiBaseUrl origin', () => {
    const config = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: 'http://localhost:8000/api',
      VITE_DJANGO_ADMIN_URL: '/custom-admin/',
    });
    assert.equal(config.djangoAdminUrl, 'http://localhost:8000/custom-admin/');
  });

  it('resolves production API URL and Django Admin URL targeting Render on chococandy.in without same-origin overwrite', () => {
    env.window.location = new URL('https://chococandy.in/checkout');
    envModule.resetFrontendEnvCache();

    // With explicit production env var
    const configWithEnv = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: 'https://chococandy.onrender.com/api',
    });
    assert.equal(configWithEnv.apiBaseUrl, 'https://chococandy.onrender.com/api');
    assert.equal(configWithEnv.djangoAdminUrl, 'https://chococandy.onrender.com/admin/');

    // In browser runtime via getFrontendEnv()
    const liveConfig = envModule.getFrontendEnv();
    assert.notEqual(liveConfig.apiBaseUrl, 'https://chococandy.in/api', 'Must not overwrite with chococandy.in origin');
    assert.notEqual(liveConfig.djangoAdminUrl, 'https://chococandy.in/admin/', 'Must not route Django Admin to Cloudflare Pages');
    assert.equal(liveConfig.apiBaseUrl, 'http://127.0.0.1:8000/api', 'Preserves configured backend URL');
  });

  it('resolves production API URL and Django Admin URL targeting Render on www.chococandy.in without same-origin overwrite', () => {
    env.window.location = new URL('https://www.chococandy.in/products');
    envModule.resetFrontendEnvCache();

    const config = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: 'https://chococandy.onrender.com/api',
    });
    assert.equal(config.apiBaseUrl, 'https://chococandy.onrender.com/api');
    assert.equal(config.djangoAdminUrl, 'https://chococandy.onrender.com/admin/');

    const liveConfig = envModule.getFrontendEnv();
    assert.notEqual(liveConfig.apiBaseUrl, 'https://www.chococandy.in/api');
    assert.notEqual(liveConfig.djangoAdminUrl, 'https://www.chococandy.in/admin/');
  });

  it('preserves localhost development URLs and does not overwrite explicitly configured backend URLs', () => {
    env.window.location = new URL('http://localhost:5173/');
    envModule.resetFrontendEnvCache();

    const localConfig = envModule.getFrontendEnv();
    assert.equal(localConfig.apiBaseUrl, 'http://127.0.0.1:8000/api');
    assert.equal(localConfig.djangoAdminUrl, 'http://127.0.0.1:8000/admin/');

    // Explicit override test
    const customConfig = envModule.resolveFrontendEnv({
      VITE_API_BASE_URL: 'http://192.168.1.100:8000/api',
      VITE_DJANGO_ADMIN_URL: 'http://192.168.1.100:8000/admin/',
    });
    assert.equal(customConfig.apiBaseUrl, 'http://192.168.1.100:8000/api');
    assert.equal(customConfig.djangoAdminUrl, 'http://192.168.1.100:8000/admin/');
  });

  it('falls back to production Render backend URLs when running on production hosts without VITE_API_BASE_URL', () => {
    env.window.location = new URL('https://chococandy.in/');
    envModule.resetFrontendEnvCache();

    const prodDefaultConfig = envModule.resolveFrontendEnv({});
    assert.equal(prodDefaultConfig.apiBaseUrl, 'https://chococandy.onrender.com/api');
    assert.equal(prodDefaultConfig.djangoAdminUrl, 'https://chococandy.onrender.com/admin/');

    env.window.location = new URL('http://localhost:5173/');
    envModule.resetFrontendEnvCache();
  });

  // -------------------------------------------------------------------------
  // 2. Component Navigation & Security Verification
  // -------------------------------------------------------------------------
  async function mountAdminPage(userRole = 'staff') {
    const container = env.document.createElement('div');
    env.document.body.appendChild(container);

    // 1. Mock API responses for admin overview before configuring client
    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.endsWith('/auth/me/')) {
        return jsonResponse({
          id: 1,
          email: `${userRole}@chococandy.local`,
          first_name: 'Piyush',
          last_name: 'Admin',
          role: userRole,
          date_joined: '2026-11-01T10:00:00Z',
        });
      }
      if (target.includes('/api/admin/overview/')) {
        return jsonResponse({
          catalog: { total_products: 42, active_products: 40, total_categories: 8 },
          orders: { total_orders: 15, pending_orders: 2, total_revenue: '12500.00', paid_revenue: '10000.00', paid_orders: 10, cod_orders: 5 },
          engagement: { total_event_inquiries: 5, new_inquiries: 1, total_reviews: 10, total_wishlists: 7 },
          customers: { total_customers: 25, active_customers: 20 },
          stores: { total_stores: 4, active_stores: 4 },
        });
      }
      if (target.includes('/api/admin/categories/')) {
        return jsonResponse({ count: 0, results: [] });
      }
      if (target.includes('/api/admin/orders/')) {
        return jsonResponse({ count: 0, total_pages: 1, results: [] });
      }
      if (target.includes('/api/events/admin/inquiries/')) {
        return jsonResponse({ count: 0, total_pages: 1, results: [] });
      }
      if (target.includes('/api/admin/products/')) {
        return jsonResponse({ count: 42, total_pages: 3, results: [] });
      }
      return jsonResponse({});
    };

    // 2. Reset client cache so it binds the freshly installed mock fetch
    apiModule.resetApiClientCache();
    apiModule.tokenStore.setTokens({ access: `${userRole}-access-token`, refresh: `${userRole}-refresh-token` });
    const store = apiModule.tokenStore;
    const client = apiModule.getApiClient();
    const transport = apiModule.createAuthTransport(() => client, store);

    let root;
    await React.act(async () => {
      root = createRoot(container);
      root.render(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/admin-overview'] },
          React.createElement(
            contextModule.AuthProvider,
            { transport, tokenStore: store },
            React.createElement(pagesModule.AdminOverviewPage, null),
          ),
        ),
      );
      await flushAsyncTicks(20);
    });

    // Wait until profile is fetched and state transitions
    await React.act(async () => {
      for (let attempt = 0; attempt < 25; attempt++) {
        await flushAsyncTicks(20);
        if (userRole === 'staff' && container.querySelector('a[href*="/admin/"]')) {
          break;
        }
        if (userRole === 'customer' && container.textContent.includes('Staff Access Required')) {
          break;
        }
      }
    });

    return {
      container,
      async unmount() {
        await React.act(async () => {
          root.unmount();
        });
        container.remove();
      },
    };
  }

  it('renders Django Admin button targeting the backend Django Admin URL with target="_blank" for staff', async () => {
    const { container, unmount } = await mountAdminPage('staff');

    const links = Array.from(container.querySelectorAll('a'));
    const djangoAdminLink = links.find((l) => l.textContent?.includes('Django Admin'));

    assert.ok(djangoAdminLink, 'Django Admin link is rendered in Admin Overview header');
    const href = djangoAdminLink.getAttribute('href');

    // Crucial check: Must NOT be relative '/admin/' (which causes React 404)
    assert.notEqual(href, '/admin/', 'Must not use relative path /admin/ that triggers SPA 404');
    assert.match(href, /^https?:\/\/.*\/admin\/$/, 'Must be an absolute HTTP(S) URL to Django Admin');
    assert.equal(djangoAdminLink.getAttribute('target'), '_blank', 'Opens in a new tab');
    assert.match(djangoAdminLink.getAttribute('rel'), /noopener/, 'Has secure noopener attribute');
    assert.match(djangoAdminLink.getAttribute('rel'), /noreferrer/, 'Has secure noreferrer attribute');

    // Verify CHOCOCANDY Operations Console features remain active
    assert.ok(container.textContent.includes('CHOCOCANDY Operations Console'), 'Operations Console header present');
    assert.ok(container.textContent.includes('Dashboard'), 'Dashboard tab present');
    assert.ok(container.textContent.includes('Bulk Product Upload'), 'Bulk Upload tab present');

    await unmount();
  });

  it('guards AdminOverviewPage when accessed by a regular customer user', async () => {
    const { container, unmount } = await mountAdminPage('customer');

    assert.ok(
      container.textContent.includes('Staff Access Required'),
      'Blocks regular customer and displays Staff Access Required guard',
    );
    assert.ok(
      !container.textContent.includes('Django Admin'),
      'Does not render administrative action links to unauthorized customers',
    );

    await unmount();
  });
});
