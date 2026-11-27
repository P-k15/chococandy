import assert from 'node:assert/strict';
import fs from 'node:fs';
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

describe('CHOCOCANDY Vendor Admin Console — Comprehensive Workflows', () => {
  let viteServer;
  let env;
  let React;
  let createRoot;
  let MemoryRouter;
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
  });

  async function mountVendorConsole() {
    const container = env.document.createElement('div');
    env.document.body.appendChild(container);

    globalThis.fetch = async (url, options = {}) => {
      const target = String(url);
      const method = (options.method || 'GET').toUpperCase();

      if (target.endsWith('/auth/me/')) {
        return jsonResponse({
          id: 1,
          email: 'vendor@chococandy.local',
          first_name: 'Piyush',
          last_name: 'Vendor',
          role: 'staff',
          date_joined: '2026-11-01T10:00:00Z',
        });
      }

      if (target.includes('/api/admin/overview/')) {
        return jsonResponse({
          catalog: {
            total_categories: 6,
            active_categories: 6,
            total_products: 48,
            active_products: 45,
            available_products: 42,
            out_of_stock_products: 3,
            low_stock_products: 4,
            total_stores: 1,
            active_stores: 1,
          },
          customers: { total_customers: 32, active_customers: 28 },
          orders: {
            total_orders: 20,
            paid_orders: 14,
            cod_orders: 6,
            razorpay_orders: 14,
            pending_orders: 3,
            confirmed_orders: 4,
            delivered_orders: 10,
            cancelled_orders: 3,
            paid_revenue: '15400.00',
            cod_committed_total: '3200.00',
          },
          engagement: {
            active_coupons: 3,
            total_event_inquiries: 8,
            new_event_inquiries: 2,
            total_wishlists: 12,
            active_carts: 5,
          },
          recent_orders: [],
          recent_inquiries: [],
        });
      }

      if (target.includes('/api/admin/categories/')) {
        return jsonResponse({
          count: 2,
          results: [
            { id: 1, name: 'Truffles & Pralines', slug: 'truffles', is_active: true, product_count: 20 },
            { id: 2, name: 'Gift Hampers', slug: 'gift-hampers', is_active: true, product_count: 12 },
          ],
        });
      }

      if (target.includes('/api/admin/products/')) {
        if (method === 'POST') {
          return jsonResponse({
            message: 'Product created.',
            product: { id: 'new-prod-uuid', name: 'Assorted Dark Truffles Box', price: '499.00', stock_quantity: 25 },
          }, 201);
        }
        if (method === 'PATCH') {
          return jsonResponse({ message: 'Product updated.' }, 200);
        }
        return jsonResponse({
          count: 2,
          total_pages: 1,
          page: 1,
          page_size: 15,
          low_stock_count: 1,
          results: [
            {
              id: 'prod-uuid-1',
              name: 'Belgian Dark Truffles 200g',
              slug: 'belgian-dark-truffles',
              sku: 'TRUF-001',
              price: '349.00',
              original_price: '449.00',
              stock_quantity: 4,
              is_available: true,
              is_featured: true,
              is_active: true,
              category: { id: 1, name: 'Truffles & Pralines', slug: 'truffles' },
            },
            {
              id: 'prod-uuid-2',
              name: 'Signature Chocolate Hamper',
              slug: 'signature-hamper',
              sku: 'HAMP-002',
              price: '1299.00',
              original_price: '1499.00',
              stock_quantity: 18,
              is_available: true,
              is_featured: true,
              is_active: true,
              category: { id: 2, name: 'Gift Hampers', slug: 'gift-hampers' },
            },
          ],
        });
      }

      if (target.includes('/api/orders/admin/ord-uuid-1/')) {
        return jsonResponse({
          id: 'ord-uuid-1',
          order_number: 'ORD-20261117-001',
          customer_name: 'Anita Sharma',
          customer_email: 'anita@example.com',
          total_amount: '698.00',
          subtotal: '698.00',
          shipping_fee: '0.00',
          discount_amount: '0.00',
          order_status: 'pending',
          payment_status: 'paid',
          payment_method: 'razorpay',
          item_count: 2,
          created_at: '2026-11-17T12:00:00Z',
          items: [
            { id: 'item-1', product_name: 'Dark Truffles', quantity: 2, unit_price: '349.00', total_price: '698.00' },
          ],
        });
      }

      if (target.includes('/api/orders/admin/')) {
        return jsonResponse({
          count: 1,
          total_pages: 1,
          page: 1,
          results: [
            {
              id: 'ord-uuid-1',
              order_number: 'ORD-20261117-001',
              customer_name: 'Anita Sharma',
              customer_email: 'anita@example.com',
              total_amount: '698.00',
              subtotal: '698.00',
              shipping_fee: '0.00',
              discount_amount: '0.00',
              order_status: 'pending',
              payment_status: 'paid',
              payment_method: 'razorpay',
              item_count: 2,
              created_at: '2026-11-17T12:00:00Z',
            },
          ],
        });
      }

      if (target.includes('/api/admin/customers/')) {
        return jsonResponse({
          count: 1,
          total_pages: 1,
          page: 1,
          results: [
            {
              id: 10,
              email: 'customer1@chococandy.test',
              name: 'Pooja Verma',
              phone: '+91 98765 00000',
              is_staff: false,
              date_joined: '2026-11-10T08:00:00Z',
              order_count: 3,
            },
          ],
        });
      }

      if (target.includes('/api/admin/coupons/')) {
        return jsonResponse({
          count: 1,
          results: [
            {
              id: 'coupon-uuid-1',
              code: 'SWEET15',
              description: '15% off first order',
              discount_type: 'percentage',
              discount_value: '15.00',
              minimum_cart_value: '400.00',
              is_active: true,
              created_at: '2026-11-01T10:00:00Z',
            },
          ],
        });
      }

      if (target.includes('/api/admin/store-settings/')) {
        return jsonResponse({
          store: {
            id: 1,
            name: 'CHOCOCANDY Flagship Boutique',
            slug: 'chococandy-flagship',
            address: '42 Chocolate Boulevard',
            city: 'Mumbai',
            state: 'Maharashtra',
            pincode: '400001',
            phone_number: '+91 98765 43210',
            email: 'hello@chococandy.com',
            is_active: true,
          },
          serviceable_pincodes: [
            { id: 'pin-1', pincode: '400001', is_active: true },
            { id: 'pin-2', pincode: '400050', is_active: true },
          ],
        });
      }

      return jsonResponse({});
    };

    apiModule.resetApiClientCache();
    apiModule.tokenStore.setTokens({ access: 'staff-access', refresh: 'staff-refresh' });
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

    // Wait until dashboard loads
    await React.act(async () => {
      for (let attempt = 0; attempt < 25; attempt++) {
        await flushAsyncTicks(20);
        if (container.textContent.includes('Welcome back, Piyush!')) {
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

  // -------------------------------------------------------------------------
  // 1. Dashboard Layout & Metrics Verification
  // -------------------------------------------------------------------------
  it('renders vendor-friendly greeting, 4 essential summary cards, and attention-required alert banner', async () => {
    const { container, unmount } = await mountVendorConsole();

    // Welcome greeting
    assert.ok(container.textContent.includes('Welcome back, Piyush!'), 'Greeting renders vendor name');
    assert.ok(container.textContent.includes('Here is what is happening with your CHOCOCANDY store today.'), 'Friendly subtext');

    // 4 Essential Summary Cards
    assert.ok(container.textContent.includes('New Orders'), 'New Orders card label');
    assert.ok(container.textContent.includes('Orders to Process'), 'Orders to Process card label');
    assert.ok(container.textContent.includes('Total Products'), 'Total Products card label');
    assert.ok(container.textContent.includes('Low Stock Products'), 'Low Stock card label');

    // Attention Required Banner
    assert.ok(container.textContent.includes('Attention Required'), 'Attention Required banner rendered');
    assert.ok(container.textContent.includes('3 new order(s) waiting to be processed'), 'Actionable order alert');
    assert.ok(container.textContent.includes('4 product(s) are running low on inventory'), 'Actionable inventory alert');

    // Navigation sections in sidebar
    const navText = container.querySelector('.vendor-sidebar')?.textContent || '';
    assert.ok(navText.includes('Dashboard'), 'Dashboard nav item');
    assert.ok(navText.includes('Products'), 'Products nav item');
    assert.ok(navText.includes('Stock Management'), 'Stock nav item');
    assert.ok(navText.includes('Categories'), 'Categories nav item');
    assert.ok(navText.includes('Bulk Product Upload'), 'Bulk Add Products nav item');
    assert.ok(navText.includes('All Orders'), 'Orders nav item');
    assert.ok(navText.includes('Customer Roster'), 'Customers nav item');
    assert.ok(navText.includes('Coupons & Discounts'), 'Coupons nav item');
    assert.ok(navText.includes('Store & Delivery Settings'), 'Settings nav item');

    await unmount();
  });

  // -------------------------------------------------------------------------
  // 2. Tab Navigation & Product Catalog Workflow
  // -------------------------------------------------------------------------
  it('navigates to Products tab, displays inventory status pills, and provides Add Product modal trigger', async () => {
    const { container, unmount } = await mountVendorConsole();

    // Click on Products nav item
    const navButtons = Array.from(container.querySelectorAll('.vendor-nav-btn'));
    const productsNav = navButtons.find((btn) => btn.textContent.includes('Products'));
    assert.ok(productsNav, 'Found Products navigation button');

    await React.act(async () => {
      productsNav.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
      await flushAsyncTicks(30);
    });

    // Verify Product Catalog header & Add New Product button
    assert.ok(container.textContent.includes('Product Catalog'), 'Switched to Product Catalog view');
    const addProductBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Add New Product') || b.textContent.includes('Add Product'),
    );
    assert.ok(addProductBtn, 'Prominent + Add New Product button is present');

    // Verify product rows and status badges
    assert.ok(container.textContent.includes('Belgian Dark Truffles 200g'), 'First product rendered');
    assert.ok(container.textContent.includes('Low: 4'), 'Low stock pill rendered');
    assert.ok(container.textContent.includes('Signature Chocolate Hamper'), 'Second product rendered');
    assert.ok(container.textContent.includes('18 in stock'), 'Normal stock pill rendered');

    // Click + Add Product to open modal
    await React.act(async () => {
      addProductBtn.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
      await flushAsyncTicks(20);
    });

    // Check modal labels in simple language
    assert.ok(container.textContent.includes('Add New Product'), 'Modal title is Add New Product');
    assert.ok(container.textContent.includes('Selling Price'), 'Label uses Selling Price');
    assert.ok(container.textContent.includes('Available Stock Quantity'), 'Label uses Available Stock Quantity');

    await unmount();
  });

  // -------------------------------------------------------------------------
  // 3. Bulk Product Upload Guided Stepper
  // -------------------------------------------------------------------------
  it('renders guided 6-step bulk product upload workflow with template download links', async () => {
    const { container, unmount } = await mountVendorConsole();

    // Click on Bulk Product Upload nav
    const navButtons = Array.from(container.querySelectorAll('.vendor-nav-btn'));
    const bulkNav = navButtons.find((btn) => btn.textContent.includes('Bulk Product Upload'));
    assert.ok(bulkNav, 'Found Bulk Upload button');

    await React.act(async () => {
      bulkNav.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
      await flushAsyncTicks(30);
    });

    // Stepper labels
    assert.ok(container.textContent.includes('Download Template'), 'Step 1: Download Template');
    assert.ok(container.textContent.includes('Upload File'), 'Step 2: Upload File');
    assert.ok(container.textContent.includes('Preview Products'), 'Step 3: Preview Products');
    assert.ok(container.textContent.includes('Confirm Import'), 'Step 5: Confirm Import');

    // Download links point to verified static template assets with download filenames
    const allLinks = Array.from(container.querySelectorAll('a'));
    const downloadCsv = allLinks.find((a) => a.textContent?.includes('Download CSV Template'));
    assert.ok(downloadCsv, 'Download CSV template link present');
    assert.equal(
      downloadCsv.getAttribute('href'),
      '/templates/chococandy_product_upload_template.csv',
      'CSV template href points to static CSV template',
    );
    assert.equal(
      downloadCsv.getAttribute('download'),
      'chococandy_product_upload_template.csv',
      'CSV template link specifies download filename',
    );
    assert.ok(
      fs.existsSync(path.join(projectRoot, 'public', 'templates', 'chococandy_product_upload_template.csv')),
      'Static CSV template asset exists on disk',
    );

    const downloadXlsx = allLinks.find((a) => a.textContent?.includes('Download Excel'));
    assert.ok(downloadXlsx, 'Download Excel template link present');
    assert.equal(
      downloadXlsx.getAttribute('href'),
      '/templates/chococandy_product_upload_template.xlsx',
      'Excel template href points to static XLSX template',
    );
    assert.equal(
      downloadXlsx.getAttribute('download'),
      'chococandy_product_upload_template.xlsx',
      'Excel template link specifies download filename',
    );
    assert.ok(
      fs.existsSync(path.join(projectRoot, 'public', 'templates', 'chococandy_product_upload_template.xlsx')),
      'Static XLSX template asset exists on disk',
    );

    await unmount();
  });

  // -------------------------------------------------------------------------
  // 4. Order Management & Status Progression
  // -------------------------------------------------------------------------
  it('lists orders with monetary totals and status pills, and supports viewing order details', async () => {
    const { container, unmount } = await mountVendorConsole();

    // Click on Orders nav
    const navButtons = Array.from(container.querySelectorAll('.vendor-nav-btn'));
    const ordersNav = navButtons.find((btn) => btn.textContent.includes('All Orders'));
    assert.ok(ordersNav, 'Found All Orders navigation button');

    await React.act(async () => {
      ordersNav.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
      await flushAsyncTicks(30);
    });

    assert.ok(container.textContent.includes('Customer Orders'), 'Orders view loaded');
    assert.ok(container.textContent.includes('ORD-20261117-001'), 'Order number rendered');
    assert.ok(container.textContent.includes('Anita Sharma'), 'Customer name rendered');
    assert.ok(container.textContent.includes('₹698.00'), 'Order total rendered');

    // Click View Details
    const viewDetailBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('View Details'),
    );
    assert.ok(viewDetailBtn, 'View Details button is present');

    await React.act(async () => {
      viewDetailBtn.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
      await flushAsyncTicks(30);
    });

    assert.ok(container.textContent.includes('Order #ORD-20261117-001'), 'Order detail modal opened');
    assert.ok(container.textContent.includes('Confirm Order'), 'Action button to advance status is present');

    await unmount();
  });

  // -------------------------------------------------------------------------
  // 5. Store Settings & Serviceability Management
  // -------------------------------------------------------------------------
  it('displays store information, availability toggle, and serviceable delivery pincodes', async () => {
    const { container, unmount } = await mountVendorConsole();

    // Click on Settings nav
    const navButtons = Array.from(container.querySelectorAll('.vendor-nav-btn'));
    const settingsNav = navButtons.find((btn) => btn.textContent.includes('Store & Delivery Settings'));
    assert.ok(settingsNav, 'Found Store Settings button');

    await React.act(async () => {
      settingsNav.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true }));
      await flushAsyncTicks(30);
    });

    assert.ok(container.textContent.includes('Store Information'), 'Store information section rendered');
    assert.ok(container.textContent.includes('Delivery Serviceability'), 'Delivery serviceability section rendered');
    assert.ok(container.textContent.includes('Store is currently OPEN to receive customer orders'), 'Store availability toggle present');
    assert.ok(container.textContent.includes('400001'), 'Serviceable pincode 400001 listed');
    assert.ok(container.textContent.includes('400050'), 'Serviceable pincode 400050 listed');

    await unmount();
  });
});
