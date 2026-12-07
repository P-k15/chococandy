import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { flushAsyncTicks, installTestDomEnvironment } from './helpers/domShim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const require = createRequire(path.join(projectRoot, 'package.json'));
const { createServer } = require('vite');

describe('CHOCOCANDY Temporary Maintenance Mode', () => {
  let viteServer;
  let env;
  let React;
  let createRoot;
  let appModule;
  let maintenanceConfigModule;
  let middlewareModule;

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
    maintenanceConfigModule = await viteServer.ssrLoadModule('/src/config/maintenance.ts');
    appModule = await viteServer.ssrLoadModule('/src/App.tsx');
    middlewareModule = await import(pathToFileURL(path.join(projectRoot, 'functions', '_middleware.js')).href);
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  beforeEach(() => {
    while (env.document.body.firstChild) {
      env.document.body.removeChild(env.document.body.firstChild);
    }
  });

  it('enables MAINTENANCE_MODE switch and preserves AppRoutes for storefront recovery', () => {
    assert.equal(maintenanceConfigModule.MAINTENANCE_MODE, true);
    assert.equal(typeof appModule.App, 'function');
    assert.equal(typeof appModule.AppRoutes, 'function');
  });

  it('renders required maintenance copy, zero images/links/buttons, and makes zero backend API calls', async () => {
    const fetchCalls = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      fetchCalls.push({ url: String(url), init });
      throw new Error('Unexpected fetch during maintenance mode');
    };

    const container = env.document.createElement('div');
    env.document.body.appendChild(container);
    const root = createRoot(container);

    try {
      root.render(React.createElement(appModule.App));
      await flushAsyncTicks();

      const text = container.textContent || '';
      assert.match(text, /CHOCOCANDY/);
      assert.match(text, /We'll Be Back Soon!/);
      assert.match(
        text,
        /We're making a few improvements to bring you a better shopping experience\. CHOCOCANDY is temporarily unavailable while we work behind the scenes\./,
      );
      assert.match(text, /Thank you for your patience and understanding\./);
      assert.match(text, /© 2026 CHOCOCANDY\. All rights reserved\./);

      assert.equal(container.querySelectorAll('a').length, 0);
      assert.equal(container.querySelectorAll('button').length, 0);
      assert.equal(container.querySelectorAll('img').length, 0);
      assert.equal(fetchCalls.length, 0);
    } finally {
      root.unmount();
      globalThis.fetch = originalFetch;
    }
  });

  it('Cloudflare Pages middleware returns HTTP 503 for page routes and passes static assets through', async () => {
    for (const routePath of ['/', '/products', '/cart', '/checkout', '/account']) {
      let nextCalled = false;
      const response = await middlewareModule.onRequest({
        request: new Request(`https://chococandy.in${routePath}`),
        env: {
          ASSETS: {
            fetch: async () => new Response('<!doctype html><html><body>Maintenance</body></html>', { status: 200 }),
          },
        },
        next: async () => {
          nextCalled = true;
          return new Response('asset', { status: 200 });
        },
      });

      assert.equal(nextCalled, false, `Expected middleware to intercept ${routePath}`);
      assert.equal(response.status, 503, `Expected 503 for ${routePath}`);
      assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
      assert.match(await response.text(), /Maintenance/);
    }

    for (const assetPath of ['/assets/index-123.js', '/assets/index-123.css', '/favicon.ico', '/site.webmanifest']) {
      let nextCalled = false;
      const response = await middlewareModule.onRequest({
        request: new Request(`https://chococandy.in${assetPath}`),
        env: { ASSETS: { fetch: async () => new Response('', { status: 500 }) } },
        next: async () => {
          nextCalled = true;
          return new Response('ok', { status: 200 });
        },
      });

      assert.equal(nextCalled, true, `Expected static asset ${assetPath} to pass through`);
      assert.equal(response.status, 200);
    }
  });
});
