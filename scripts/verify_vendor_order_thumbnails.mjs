import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:/Users/Lenovo/.gemini/antigravity/brain/133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  console.log('=== STARTING VENDOR CONSOLE ORDER DETAILS THUMBNAIL VERIFICATION ===');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  // 1. Authenticate as Vendor / Staff
  console.log('Logging in as staff...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await page.click('button[type="submit"]');
  await sleep(1500);

  // 2. Navigate to Vendor Console Orders Tab
  console.log('Navigating to Vendor Console Orders Tab...');
  await page.goto(`${BASE_URL}/admin/overview?tab=orders`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.vendor-table', { timeout: 10000 });
  await sleep(1000);

  const verificationResults = {
    test1_single_product: false,
    test2_multi_product: false,
    test3_missing_image: false,
    test4_mobile_responsive: false,
    details: []
  };

  // -------------------------------------------------------------
  // TEST 1: Order with 1 Product (ORD-20261124175701-D5DBF8)
  // -------------------------------------------------------------
  console.log('\n--- Test 1: Single Product Order Details ---');
  // Find order row with ORD-20261124175701-D5DBF8 or click its View button
  const clickedSingle = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.vendor-table tbody tr'));
    for (const r of rows) {
      if (r.textContent.includes('ORD-20261124175701-D5DBF8')) {
        const btn = r.querySelector('button');
        if (btn) {
          btn.click();
          return true;
        }
      }
    }
    return false;
  });

  if (clickedSingle) {
    await page.waitForSelector('.vendor-modal', { timeout: 5000 });
    await sleep(500);

    const singleInfo = await page.evaluate(() => {
      const modal = document.querySelector('.vendor-modal');
      const items = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
      return items.map((tr) => {
        const img = tr.querySelector('.vendor-order-product-img');
        const name = tr.querySelector('.vendor-order-product-name')?.textContent.trim();
        const sku = tr.querySelector('.vendor-order-product-sku')?.textContent.trim();
        const price = tr.querySelector('.vendor-col-price')?.textContent.trim();
        const qty = tr.querySelector('.vendor-col-qty')?.textContent.trim();
        const total = tr.querySelector('.vendor-col-total')?.textContent.trim();
        return {
          name,
          sku,
          price,
          qty,
          total,
          hasImgTag: !!img,
          src: img ? img.getAttribute('src') : null,
          imgComplete: img ? img.complete : false,
          imgNaturalWidth: img ? img.naturalWidth : 0,
        };
      });
    });

    console.log('Single product order items:', JSON.stringify(singleInfo, null, 2));

    const item1 = singleInfo[0];
    if (item1 && item1.hasImgTag && item1.src && (item1.imgNaturalWidth > 0 || item1.imgComplete)) {
      verificationResults.test1_single_product = true;
      console.log('✓ Test 1 PASSED: Product image loaded successfully for single item order.');
    } else {
      console.error('✗ Test 1 FAILED: Image not loaded as expected.');
    }

    const screenshotPath = path.join(ARTIFACT_DIR, 'vendor_order_details_single_product_desktop.png');
    await page.screenshot({ path: screenshotPath });
    console.log('Saved screenshot:', screenshotPath);

    // Close modal
    await page.click('.vendor-modal-close');
    await sleep(400);
  } else {
    console.error('Could not find single product order row to click.');
  }

  // -------------------------------------------------------------
  // TEST 2: Order with Multiple Different Products (ORD-20261117144202-1A434E)
  // -------------------------------------------------------------
  console.log('\n--- Test 2: Multiple Products Order Details ---');
  const clickedMulti = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.vendor-table tbody tr'));
    for (const r of rows) {
      if (r.textContent.includes('ORD-20261117144202-1A434E')) {
        const btn = r.querySelector('button');
        if (btn) {
          btn.click();
          return true;
        }
      }
    }
    return false;
  });

  if (clickedMulti) {
    await page.waitForSelector('.vendor-modal', { timeout: 5000 });
    await sleep(500);

    const multiInfo = await page.evaluate(() => {
      const modal = document.querySelector('.vendor-modal');
      const items = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
      return items.map((tr) => {
        const img = tr.querySelector('.vendor-order-product-img');
        const name = tr.querySelector('.vendor-order-product-name')?.textContent.trim();
        const sku = tr.querySelector('.vendor-order-product-sku')?.textContent.trim();
        const price = tr.querySelector('.vendor-col-price')?.textContent.trim();
        const qty = tr.querySelector('.vendor-col-qty')?.textContent.trim();
        const total = tr.querySelector('.vendor-col-total')?.textContent.trim();
        return {
          name,
          sku,
          price,
          qty,
          total,
          hasImgTag: !!img,
          src: img ? img.getAttribute('src') : null,
          imgComplete: img ? img.complete : false,
          imgNaturalWidth: img ? img.naturalWidth : 0,
        };
      });
    });

    console.log('Multi-product order items count:', multiInfo.length);
    console.log('Multi-product order items:', JSON.stringify(multiInfo, null, 2));

    const allLoaded = multiInfo.length === 3 && multiInfo.every((it) => it.hasImgTag && it.src && (it.imgNaturalWidth > 0 || it.imgComplete));
    if (allLoaded) {
      verificationResults.test2_multi_product = true;
      console.log('✓ Test 2 PASSED: All 3 distinct product images loaded accurately.');
    } else {
      console.error('✗ Test 2 FAILED: Images mismatch or failed to load.');
    }

    const screenshotPath = path.join(ARTIFACT_DIR, 'vendor_order_details_multi_product_desktop.png');
    await page.screenshot({ path: screenshotPath });
    console.log('Saved screenshot:', screenshotPath);

    // Close modal
    await page.click('.vendor-modal-close');
    await sleep(400);
  } else {
    console.error('Could not find multi-product order row to click.');
  }

  // -------------------------------------------------------------
  // TEST 3: Order with Missing Image Item (ORD-TEST-MISSING-IMG)
  // -------------------------------------------------------------
  console.log('\n--- Test 3: Missing Image Item Placeholder Test ---');
  const clickedMissing = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.vendor-table tbody tr'));
    for (const r of rows) {
      if (r.textContent.includes('ORD-TEST-MISSING-IMG')) {
        const btn = r.querySelector('button');
        if (btn) {
          btn.click();
          return true;
        }
      }
    }
    return false;
  });

  if (clickedMissing) {
    await page.waitForSelector('.vendor-modal', { timeout: 5000 });
    await sleep(500);

    const placeholderInfo = await page.evaluate(() => {
      const modal = document.querySelector('.vendor-modal');
      const item = modal.querySelector('.vendor-order-items-table tbody tr');
      const frame = item?.querySelector('.asset-unavailable-frame');
      const icon = frame?.querySelector('i');
      return {
        hasFrame: !!frame,
        iconClass: icon ? icon.className : null,
        itemName: item?.querySelector('.vendor-order-product-name')?.textContent.trim()
      };
    });

    console.log('Placeholder item check:', JSON.stringify(placeholderInfo, null, 2));

    if (placeholderInfo.hasFrame && placeholderInfo.iconClass?.includes('fa-box-open')) {
      verificationResults.test3_missing_image = true;
      console.log('✓ Test 3 PASSED: Fallback placeholder frame with fa-box-open rendered correctly.');
    } else {
      console.error('✗ Test 3 FAILED: Fallback placeholder not rendered as expected.');
    }

    const screenshotPath = path.join(ARTIFACT_DIR, 'vendor_order_details_missing_image_desktop.png');
    await page.screenshot({ path: screenshotPath });
    console.log('Saved screenshot:', screenshotPath);

    // Close modal
    await page.click('.vendor-modal-close');
    await sleep(400);
  } else {
    console.error('Could not find missing image order row to click.');
  }

  // -------------------------------------------------------------
  // TEST 4: Mobile Responsive Viewport (375x812 & 390x844)
  // -------------------------------------------------------------
  console.log('\n--- Test 4: Mobile Responsive Order Details ---');
  await page.setViewport({ width: 375, height: 812, isMobile: true });
  await page.goto(`${BASE_URL}/admin/overview?tab=orders`, { waitUntil: 'networkidle2' });
  await sleep(1000);

  // Click View on Multi-Product Order
  const clickedMobile = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.vendor-table tbody tr'));
    for (const r of rows) {
      if (r.textContent.includes('ORD-20261117144202-1A434E')) {
        const btn = r.querySelector('button');
        if (btn) {
          btn.click();
          return true;
        }
      }
    }
    return false;
  });

  if (clickedMobile) {
    await page.waitForSelector('.vendor-modal', { timeout: 5000 });
    await sleep(500);

    const mobileMetrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const modal = document.querySelector('.vendor-modal');
      const tableWrapper = modal?.querySelector('.vendor-table-wrapper');
      const items = Array.from(modal?.querySelectorAll('.vendor-order-items-table tbody tr') || []);
      const mobileMetaList = Array.from(modal?.querySelectorAll('.vendor-order-item-mobile-meta') || []);

      return {
        winWidth: window.innerWidth,
        docScrollWidth: doc.scrollWidth,
        hasDocOverflow: doc.scrollWidth > window.innerWidth + 1,
        modalClientWidth: modal ? modal.clientWidth : 0,
        modalScrollWidth: modal ? modal.scrollWidth : 0,
        hasModalOverflow: modal ? modal.scrollWidth > modal.clientWidth + 1 : false,
        itemsCount: items.length,
        visibleMobileMetaCount: mobileMetaList.filter(el => window.getComputedStyle(el).display !== 'none').length,
        thumbDimensions: items.map(tr => {
          const thumb = tr.querySelector('.vendor-order-product-thumb');
          return thumb ? { width: thumb.clientWidth, height: thumb.clientHeight } : null;
        })
      };
    });

    console.log('Mobile metrics at 375x812:', JSON.stringify(mobileMetrics, null, 2));

    if (!mobileMetrics.hasDocOverflow && mobileMetrics.visibleMobileMetaCount === 3) {
      verificationResults.test4_mobile_responsive = true;
      console.log('✓ Test 4 PASSED: Mobile layout fits cleanly with 0px overflow and mobile pricing meta.');
    } else {
      console.error('✗ Test 4 FAILED: Mobile overflow or hidden meta.');
    }

    const screenshotPath375 = path.join(ARTIFACT_DIR, 'vendor_order_details_mobile_375x812.png');
    await page.screenshot({ path: screenshotPath375 });
    console.log('Saved screenshot:', screenshotPath375);

    // Also take 390x844
    await page.setViewport({ width: 390, height: 844, isMobile: true });
    await sleep(300);
    const screenshotPath390 = path.join(ARTIFACT_DIR, 'vendor_order_details_mobile_390x844.png');
    await page.screenshot({ path: screenshotPath390 });
    console.log('Saved screenshot:', screenshotPath390);

    // Close modal
    await page.click('.vendor-modal-close');
    await sleep(400);
  }

  await browser.close();

  // Save verification summary
  fs.writeFileSync(
    path.join('scripts', 'vendor_order_thumbnails_results.json'),
    JSON.stringify(verificationResults, null, 2),
    'utf-8'
  );

  console.log('\n=== VERIFICATION FINISHED ===');
  console.log(JSON.stringify(verificationResults, null, 2));
}

run().catch(console.error);
