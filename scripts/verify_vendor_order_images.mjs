import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:/Users/Lenovo/.gemini/antigravity/brain/133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';

const results = {
  total: 0,
  passed: 0,
  failed: 0,
  details: []
};

function record(name, status, details) {
  results.total++;
  if (status === 'PASSED') results.passed++;
  else results.failed++;
  results.details.push({ name, status, details });
  console.log(`[${status}] ${name}: ${details}`);
}

async function run() {
  console.log('=== STARTING VENDOR CONSOLE ORDER DETAILS PRODUCT IMAGE VERIFICATION ===');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  // 1. Authenticate as Staff/Vendor
  console.log('Logging in as Vendor / Staff...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await page.click('button[type="submit"]');
  await page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {});

  // 2. Navigate to Vendor Console Orders tab
  console.log('Navigating to Vendor Console Orders Tab...');
  await page.goto(`${BASE_URL}/admin/overview?tab=orders`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.vendor-table', { timeout: 8000 });

  // -------------------------------------------------------------------------
  // TEST 1: Open Order with 1 Product (ORD-20261124175701-D5DBF8)
  // -------------------------------------------------------------------------
  console.log('\n--- Test 1: Order with 1 Product ---');
  // Find row containing ORD-20261124175701-D5DBF8
  const singleOrderRow = await page.evaluateHandle(() => {
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    return rows.find(r => r.textContent.includes('ORD-20261124175701-D5DBF8'));
  });

  if (singleOrderRow) {
    const viewBtn = await singleOrderRow.$('button.btn-secondary, button');
    if (viewBtn) {
      await viewBtn.click();
      await page.waitForSelector('.vendor-modal', { timeout: 5000 });

      // Inspect item thumbnail
      const itemData = await page.evaluate(() => {
        const modal = document.querySelector('.vendor-modal');
        const rows = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
        return rows.map(r => {
          const img = r.querySelector('.vendor-order-product-thumb img');
          const placeholder = r.querySelector('.vendor-order-product-thumb .asset-unavailable-frame');
          const name = r.querySelector('.vendor-order-product-name')?.textContent?.trim();
          const price = r.querySelector('.vendor-col-price')?.textContent?.trim();
          const qty = r.querySelector('.vendor-col-qty')?.textContent?.trim();
          const total = r.querySelector('.vendor-col-total')?.textContent?.trim();
          return {
            name,
            price,
            qty,
            total,
            hasImg: !!img,
            imgSrc: img ? img.src : null,
            imgComplete: img ? img.complete : false,
            naturalWidth: img ? img.naturalWidth : 0,
            hasPlaceholder: !!placeholder
          };
        });
      });

      console.log('Single Order Item Details:', JSON.stringify(itemData, null, 2));

      if (itemData.length === 1 && itemData[0].hasImg && itemData[0].naturalWidth > 0) {
        record('Single Product Order Image', 'PASSED', `Loaded image for "${itemData[0].name}" (naturalWidth: ${itemData[0].naturalWidth}px)`);
      } else {
        record('Single Product Order Image', 'FAILED', `Item data: ${JSON.stringify(itemData)}`);
      }

      const scrPath = path.join(ARTIFACT_DIR, 'vendor_order_single_product_desktop.png');
      await page.screenshot({ path: scrPath, fullPage: false });
      console.log('Saved screenshot:', scrPath);

      // Close modal
      await page.click('.vendor-modal-close');
      await page.waitForFunction(() => !document.querySelector('.vendor-modal'), { timeout: 3000 });
    }
  }

  // -------------------------------------------------------------------------
  // TEST 2: Open Order with Multiple (3) Different Products (ORD-20261117144202-1A434E)
  // -------------------------------------------------------------------------
  console.log('\n--- Test 2: Order with Multiple Different Products ---');
  const multiOrderRow = await page.evaluateHandle(() => {
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    return rows.find(r => r.textContent.includes('ORD-20261117144202-1A434E'));
  });

  if (multiOrderRow) {
    const viewBtn = await multiOrderRow.$('button.btn-secondary, button');
    if (viewBtn) {
      await viewBtn.click();
      await page.waitForSelector('.vendor-modal', { timeout: 5000 });

      const multiItems = await page.evaluate(() => {
        const modal = document.querySelector('.vendor-modal');
        const rows = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
        return rows.map(r => {
          const img = r.querySelector('.vendor-order-product-thumb img');
          const placeholder = r.querySelector('.vendor-order-product-thumb .asset-unavailable-frame');
          const name = r.querySelector('.vendor-order-product-name')?.textContent?.trim();
          const price = r.querySelector('.vendor-col-price')?.textContent?.trim();
          const qty = r.querySelector('.vendor-col-qty')?.textContent?.trim();
          const total = r.querySelector('.vendor-col-total')?.textContent?.trim();
          return {
            name,
            price,
            qty,
            total,
            hasImg: !!img,
            imgSrc: img ? img.src : null,
            imgComplete: img ? img.complete : false,
            naturalWidth: img ? img.naturalWidth : 0,
            hasPlaceholder: !!placeholder
          };
        });
      });

      console.log('Multiple Order Items Details:', JSON.stringify(multiItems, null, 2));

      const allLoaded = multiItems.length === 3 && multiItems.every(it => it.hasImg && it.naturalWidth > 0);
      const uniqueImages = new Set(multiItems.map(it => it.imgSrc)).size === 3;

      if (allLoaded && uniqueImages) {
        record('Multiple Products Order Images', 'PASSED', `All 3 distinct products have matching loaded thumbnails`);
      } else {
        record('Multiple Products Order Images', 'FAILED', `Items: ${JSON.stringify(multiItems)}`);
      }

      const scrMultiPath = path.join(ARTIFACT_DIR, 'vendor_order_multiple_products_desktop.png');
      await page.screenshot({ path: scrMultiPath, fullPage: false });
      console.log('Saved screenshot:', scrMultiPath);

      // Close modal
      await page.click('.vendor-modal-close');
      await page.waitForFunction(() => !document.querySelector('.vendor-modal'), { timeout: 3000 });
    }
  }

  // -------------------------------------------------------------------------
  // TEST 3: Open Order with Missing Image (ORD-TEST-MISSING-IMG)
  // -------------------------------------------------------------------------
  console.log('\n--- Test 3: Order with Missing Image (Placeholder test) ---');
  const missingOrderRow = await page.evaluateHandle(() => {
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    return rows.find(r => r.textContent.includes('ORD-TEST-MISSING-IMG'));
  });

  if (missingOrderRow) {
    const viewBtn = await missingOrderRow.$('button.btn-secondary, button');
    if (viewBtn) {
      await viewBtn.click();
      await page.waitForSelector('.vendor-modal', { timeout: 5000 });

      const missingItem = await page.evaluate(() => {
        const modal = document.querySelector('.vendor-modal');
        const rows = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
        const r = rows[0];
        const img = r ? r.querySelector('.vendor-order-product-thumb img') : null;
        const placeholder = r ? r.querySelector('.vendor-order-product-thumb .asset-unavailable-frame') : null;
        const icon = placeholder ? placeholder.querySelector('i')?.className : null;
        return {
          hasImg: !!img,
          hasPlaceholder: !!placeholder,
          iconClass: icon,
        };
      });

      console.log('Missing Image Item Result:', JSON.stringify(missingItem, null, 2));

      if (!missingItem.hasImg && missingItem.hasPlaceholder && missingItem.iconClass.includes('fa-box-open')) {
        record('Missing Image Fallback Placeholder', 'PASSED', 'Graceful placeholder rendered with fas fa-box-open');
      } else {
        record('Missing Image Fallback Placeholder', 'FAILED', `Result: ${JSON.stringify(missingItem)}`);
      }

      const scrMissPath = path.join(ARTIFACT_DIR, 'vendor_order_missing_image_desktop.png');
      await page.screenshot({ path: scrMissPath, fullPage: false });
      console.log('Saved screenshot:', scrMissPath);

      // Close modal
      await page.click('.vendor-modal-close');
      await page.waitForFunction(() => !document.querySelector('.vendor-modal'), { timeout: 3000 });
    }
  }

  // -------------------------------------------------------------------------
  // TEST 4: Mobile Responsive Layout (390 x 844)
  // -------------------------------------------------------------------------
  console.log('\n--- Test 4: Mobile Responsive Layout (390x844) ---');
  await page.setViewport({ width: 390, height: 844, isMobile: true });
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForSelector('.vendor-table', { timeout: 8000 });

  // Open multiple product order on mobile
  const multiMobileRow = await page.evaluateHandle(() => {
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    return rows.find(r => r.textContent.includes('ORD-20261117144202-1A434E'));
  });

  if (multiMobileRow) {
    const viewBtn = await multiMobileRow.$('button.btn-secondary, button');
    if (viewBtn) {
      await viewBtn.click();
      await page.waitForSelector('.vendor-modal', { timeout: 5000 });

      const mobileMetrics = await page.evaluate(() => {
        const modal = document.querySelector('.vendor-modal');
        const modalBody = document.querySelector('.vendor-modal-body');
        const tableWrapper = document.querySelector('.vendor-table-wrapper');
        const firstRow = document.querySelector('.vendor-order-items-table tr');
        const thumb = firstRow ? firstRow.querySelector('.vendor-order-product-thumb') : null;
        const mobileMeta = firstRow ? firstRow.querySelector('.vendor-order-item-mobile-meta') : null;

        return {
          windowWidth: window.innerWidth,
          modalScrollWidth: modal ? modal.scrollWidth : 0,
          modalClientWidth: modal ? modal.clientWidth : 0,
          modalHasOverflow: modal ? modal.scrollWidth > modal.clientWidth + 1 : false,
          thumbWidth: thumb ? thumb.clientWidth : 0,
          thumbHeight: thumb ? thumb.clientHeight : 0,
          mobileMetaVisible: mobileMeta ? window.getComputedStyle(mobileMeta).display !== 'none' : false,
        };
      });

      console.log('Mobile Modal Metrics:', JSON.stringify(mobileMetrics, null, 2));

      if (!mobileMetrics.modalHasOverflow && mobileMetrics.mobileMetaVisible && mobileMetrics.thumbWidth > 0) {
        record('Mobile Order Details Layout', 'PASSED', `Zero modal overflow (scrollWidth: ${mobileMetrics.modalScrollWidth} <= clientWidth: ${mobileMetrics.modalClientWidth}), mobile meta visible`);
      } else {
        record('Mobile Order Details Layout', 'FAILED', `Metrics: ${JSON.stringify(mobileMetrics)}`);
      }

      const scrMobilePath = path.join(ARTIFACT_DIR, 'vendor_order_details_mobile_390x844.png');
      await page.screenshot({ path: scrMobilePath, fullPage: false });
      console.log('Saved screenshot:', scrMobilePath);
    }
  }

  await browser.close();

  console.log(`\n=== VERIFICATION FINISHED: Total: ${results.total}, Passed: ${results.passed}, Failed: ${results.failed} ===`);
  if (results.failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
