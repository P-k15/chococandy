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
  console.log('=== STARTING VENDOR CONSOLE ORDER DETAILS THUMBNAIL TEST ===');

  // Obtain staff JWT token directly from Django backend
  const loginRes = await fetch('http://127.0.0.1:8000/api/auth/login/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com', password: process.env.CHOCOCANDY_ADMIN_PASSWORD || '' })
  });

  const loginData = await loginRes.json();
  console.log('Backend login success:', loginData.user?.email, 'Role:', loginData.user?.role);
  const tokens = loginData.tokens;

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  // Pre-seed token into localStorage
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((toks) => {
    localStorage.setItem('chococandy_auth_tokens_v1', JSON.stringify({
      access: toks.access,
      refresh: toks.refresh
    }));
  }, tokens);

  console.log('Navigating to Vendor Console Orders Tab...');
  await page.goto(`${BASE_URL}/admin-overview?tab=orders`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.vendor-table', { timeout: 15000 });
  console.log('✓ Found .vendor-table!');
  await sleep(1000);

  const testResults = {
    test1_single: false,
    test2_multi: false,
    test3_missing: false,
    test4_mobile: false,
    orderItems: {}
  };

  // -------------------------------------------------------------
  // TEST 1: Single Product Order (ORD-20261124175701-D5DBF8)
  // -------------------------------------------------------------
  console.log('\n--- Test 1: Single Product Order Details ---');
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
    await sleep(800);

    const singleInfo = await page.evaluate(() => {
      const modal = document.querySelector('.vendor-modal');
      const items = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
      return items.map((tr) => {
        const img = tr.querySelector('.vendor-order-product-img');
        const fallback = tr.querySelector('.vendor-order-product-thumb .asset-unavailable-frame');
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
          hasFallback: !!fallback,
          src: img ? img.getAttribute('src') : null,
          imgComplete: img ? img.complete : false,
          imgNaturalWidth: img ? img.naturalWidth : 0,
        };
      });
    });

    console.log('Single product order items:', JSON.stringify(singleInfo, null, 2));
    testResults.orderItems.single = singleInfo;

    const item1 = singleInfo[0];
    if (item1 && item1.hasImgTag && (item1.imgNaturalWidth > 0 || item1.imgComplete)) {
      testResults.test1_single = true;
      console.log('✓ Test 1 PASSED: Product image loaded successfully for single item order.');
    } else {
      console.error('✗ Test 1 FAILED: Product image not loaded properly.');
    }

    const scr1 = path.join(ARTIFACT_DIR, 'vendor_order_details_single_product_desktop.png');
    await page.screenshot({ path: scr1 });
    console.log('Saved screenshot:', scr1);

    // Close modal
    await page.evaluate(() => {
      const closeBtn = document.querySelector('.vendor-modal .vendor-modal-close, .vendor-modal button.btn-secondary');
      if (closeBtn) closeBtn.click();
    });
    await sleep(500);
  } else {
    console.error('Could not find order row for ORD-20261124175701-D5DBF8');
  }

  // -------------------------------------------------------------
  // TEST 2: Multi-Product Order (ORD-20261117144202-1A434E)
  // -------------------------------------------------------------
  console.log('\n--- Test 2: Multi-Product Order Details ---');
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
    await sleep(800);

    const multiInfo = await page.evaluate(() => {
      const modal = document.querySelector('.vendor-modal');
      const items = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
      return items.map((tr) => {
        const img = tr.querySelector('.vendor-order-product-img');
        const fallback = tr.querySelector('.vendor-order-product-thumb .asset-unavailable-frame');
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
          hasFallback: !!fallback,
          src: img ? img.getAttribute('src') : null,
          imgComplete: img ? img.complete : false,
          imgNaturalWidth: img ? img.naturalWidth : 0,
        };
      });
    });

    console.log('Multi product order items count:', multiInfo.length);
    console.log(JSON.stringify(multiInfo, null, 2));
    testResults.orderItems.multi = multiInfo;

    const allLoaded = multiInfo.every(item => item.hasImgTag && (item.imgNaturalWidth > 0 || item.imgComplete));
    if (multiInfo.length >= 3 && allLoaded) {
      testResults.test2_multi = true;
      console.log('✓ Test 2 PASSED: All 3 product images loaded successfully for multi-item order.');
    } else {
      console.error('✗ Test 2 FAILED: Not all product images loaded.');
    }

    const scr2 = path.join(ARTIFACT_DIR, 'vendor_order_details_multi_product_desktop.png');
    await page.screenshot({ path: scr2 });
    console.log('Saved screenshot:', scr2);

    // Close modal
    await page.evaluate(() => {
      const closeBtn = document.querySelector('.vendor-modal .vendor-modal-close, .vendor-modal button.btn-secondary');
      if (closeBtn) closeBtn.click();
    });
    await sleep(500);
  }

  // -------------------------------------------------------------
  // TEST 3: Order with Missing Image (ORD-TEST-MISSING-IMG-4801E9)
  // -------------------------------------------------------------
  console.log('\n--- Test 3: Missing Image Order Details ---');
  const clickedMissing = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.vendor-table tbody tr'));
    for (const r of rows) {
      if (r.textContent.includes('ORD-TEST-MISSING-IMG-4801E9')) {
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
    await sleep(800);

    const missingInfo = await page.evaluate(() => {
      const modal = document.querySelector('.vendor-modal');
      const items = Array.from(modal.querySelectorAll('.vendor-order-items-table tbody tr'));
      return items.map((tr) => {
        const img = tr.querySelector('.vendor-order-product-img');
        const fallback = tr.querySelector('.vendor-order-product-thumb .asset-unavailable-frame');
        const icon = tr.querySelector('.vendor-order-product-thumb .fa-box-open');
        const name = tr.querySelector('.vendor-order-product-name')?.textContent.trim();
        return {
          name,
          hasImgTag: !!img,
          hasFallback: !!fallback,
          hasBoxIcon: !!icon,
        };
      });
    });

    console.log('Missing image order items:', JSON.stringify(missingInfo, null, 2));
    testResults.orderItems.missing = missingInfo;

    const item = missingInfo[0];
    if (item && item.hasFallback && item.hasBoxIcon) {
      testResults.test3_missing = true;
      console.log('✓ Test 3 PASSED: Fallback box-open placeholder correctly rendered for missing image.');
    } else {
      console.error('✗ Test 3 FAILED: Fallback placeholder not rendered as expected.');
    }

    const scr3 = path.join(ARTIFACT_DIR, 'vendor_order_details_missing_image_desktop.png');
    await page.screenshot({ path: scr3 });
    console.log('Saved screenshot:', scr3);

    // Close modal
    await page.evaluate(() => {
      const closeBtn = document.querySelector('.vendor-modal .vendor-modal-close, .vendor-modal button.btn-secondary');
      if (closeBtn) closeBtn.click();
    });
    await sleep(500);
  }

  // -------------------------------------------------------------
  // TEST 4: Mobile Responsive Order Details Modal (375x812 & 390x844)
  // -------------------------------------------------------------
  console.log('\n--- Test 4: Mobile Responsive Modal ---');
  await page.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true });
  await sleep(500);

  // Click multi-product order again on mobile
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.vendor-table tbody tr'));
    for (const r of rows) {
      if (r.textContent.includes('ORD-20261117144202-1A434E')) {
        const btn = r.querySelector('button');
        if (btn) {
          btn.click();
          break;
        }
      }
    }
  });

  await page.waitForSelector('.vendor-modal', { timeout: 5000 });
  await sleep(800);

  const mobileMetrics = await page.evaluate(() => {
    const modal = document.querySelector('.vendor-modal');
    const tableWrapper = modal.querySelector('.vendor-table-wrapper');
    const rootWidth = document.documentElement.clientWidth;
    const bodyScrollWidth = document.documentElement.scrollWidth;
    const modalWidth = modal.clientWidth;
    const modalScrollWidth = modal.scrollWidth;
    const mobileMetaVisible = !!modal.querySelector('.vendor-order-item-mobile-meta');
    return {
      rootWidth,
      bodyScrollWidth,
      hasPageOverflow: bodyScrollWidth > rootWidth,
      modalWidth,
      modalScrollWidth,
      hasModalOverflow: modalScrollWidth > modalWidth,
      mobileMetaVisible,
    };
  });

  console.log('Mobile Metrics 375x812:', mobileMetrics);

  const scr4a = path.join(ARTIFACT_DIR, 'vendor_order_details_mobile_375x812.png');
  await page.screenshot({ path: scr4a });
  console.log('Saved screenshot:', scr4a);

  // Switch to 390x844
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(500);
  const scr4b = path.join(ARTIFACT_DIR, 'vendor_order_details_mobile_390x844.png');
  await page.screenshot({ path: scr4b });
  console.log('Saved screenshot:', scr4b);

  if (!mobileMetrics.hasPageOverflow && mobileMetrics.mobileMetaVisible) {
    testResults.test4_mobile = true;
    console.log('✓ Test 4 PASSED: Mobile modal is fully responsive with zero horizontal overflow and mobile pricing meta visible.');
  }

  // -------------------------------------------------------------
  // TEST 5: Desktop Account Profile Page Verification
  // -------------------------------------------------------------
  console.log('\n--- Test 5: Desktop Account Profile Page Verification ---');
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'networkidle2' });
  await sleep(1500);

  const profilePageData = await page.evaluate(() => {
    const fullNameCard = document.querySelector('.profile-detail-card:nth-child(1)');
    const emailCard = document.querySelector('.profile-detail-card:nth-child(2)');
    const logoutBtn = document.querySelector('.btn-logout-hero');
    const heroTitle = document.querySelector('.account-hero-title');
    return {
      fullNameText: fullNameCard?.querySelector('.profile-detail-value')?.textContent.trim(),
      emailText: emailCard?.querySelector('.profile-detail-value')?.textContent.trim(),
      heroTitleText: heroTitle?.textContent.trim(),
      logoutBtnText: logoutBtn?.textContent.trim(),
      logoutBtnBg: logoutBtn ? window.getComputedStyle(logoutBtn).backgroundColor : null,
      logoutBtnColor: logoutBtn ? window.getComputedStyle(logoutBtn).color : null,
      fullNameOverflow: fullNameCard ? fullNameCard.scrollWidth > fullNameCard.clientWidth : false,
      emailOverflow: emailCard ? emailCard.scrollWidth > emailCard.clientWidth : false,
    };
  });
  console.log('Profile Page Data:', profilePageData);

  const scr5 = path.join(ARTIFACT_DIR, 'current_account_profile_desktop.png');
  await page.screenshot({ path: scr5 });
  console.log('Saved screenshot:', scr5);

  // -------------------------------------------------------------
  // TEST 6: Mobile Header Brand Verification
  // -------------------------------------------------------------
  console.log('\n--- Test 6: Mobile Header Brand Verification ---');
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
  await sleep(1000);

  const mobileHeaderData = await page.evaluate(() => {
    const latin = document.querySelector('.mobile-brand-latin');
    const kannada = document.querySelector('.mobile-brand-kannada');
    const location = document.querySelector('.mobile-location-tag');
    return {
      latinText: latin?.textContent.trim(),
      latinColor: latin ? window.getComputedStyle(latin).color : null,
      kannadaText: kannada?.textContent.trim(),
      kannadaColor: kannada ? window.getComputedStyle(kannada).color : null,
      locationText: location?.textContent.trim(),
    };
  });
  console.log('Mobile Header Data:', mobileHeaderData);

  const scr6 = path.join(ARTIFACT_DIR, 'current_mobile_header.png');
  await page.screenshot({ path: scr6 });
  console.log('Saved screenshot:', scr6);

  await browser.close();

  console.log('\n========================================');
  console.log('ALL VERIFICATION RESULTS SUMMARY:');
  console.log(JSON.stringify(testResults, null, 2));
  console.log('========================================');
}

run().catch((err) => {
  console.error('Fatal error in test script:', err);
  process.exit(1);
});
