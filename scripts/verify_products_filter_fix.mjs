import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';

const REQUIRED_VIEWPORTS = [
  { name: '1920px (Desktop Full HD)', width: 1920, height: 1080 },
  { name: '1440px (Desktop Standard)', width: 1440, height: 900 },
  { name: '1366px (Laptop Widescreen)', width: 1366, height: 768 },
  { name: '1024px (Small Laptop / iPad Pro)', width: 1024, height: 768 },
  { name: '818px (Target Defect Viewport)', width: 818, height: 1024 },
  { name: '768px (Tablet)', width: 768, height: 1024 },
  { name: '430px (iPhone 14/15 Pro Max)', width: 430, height: 932 },
  { name: '390px (iPhone 12/13/14)', width: 390, height: 844 },
  { name: '360px (Android Standard)', width: 360, height: 800 },
  { name: '320px (Narrow Mobile / SE)', width: 320, height: 640 },
];

async function main() {
  console.log('Starting Vite preview server on http://127.0.0.1:5173 ...');
  let server;
  try {
    server = await preview({
      preview: { port: 5173, host: '127.0.0.1', strictPort: true },
    });
  } catch (err) {
    console.log('Vite preview could not bind strict 5173, trying fallback port 5174...');
    server = await preview({
      preview: { port: 5174, host: '127.0.0.1' },
    });
  }

  const serverUrl = server.resolvedUrls.local[0] || 'http://127.0.0.1:5173';
  console.log(`Vite preview running at: ${serverUrl}`);

  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const uniqueUserDataDir = path.join(os.tmpdir(), `puppeteer_profile_${Date.now()}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: uniqueUserDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
  });

  const page = await browser.newPage();
  const auditReport = [];

  console.log('\n======================================================');
  console.log('TASK 4: MULTI-VIEWPORT RESPONSIVE AUDIT (10 VIEWPORTS)');
  console.log('======================================================');

  for (const vp of REQUIRED_VIEWPORTS) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(`${serverUrl}/products`, { waitUntil: 'networkidle2' }).catch(() => {});
    await new Promise((r) => setTimeout(r, 400));

    const check = await page.evaluate((vpWidth) => {
      const docScrollWidth = document.documentElement.scrollWidth;
      const bodyScrollWidth = document.body.scrollWidth;
      const winInnerWidth = window.innerWidth;
      const hasHorizontalScroll = docScrollWidth > winInnerWidth + 1 || bodyScrollWidth > winInnerWidth + 1;

      // Check desktop sidebar & cards if visible
      const isDesktop = vpWidth >= 769;
      let sidebarCheck = null;

      if (isDesktop) {
        const sidebar = document.querySelector('.products-sidebar');
        const searchCard = document.querySelector('.products-search-card');
        const filterCard = document.querySelector('.products-filter-card');
        const priceGrid = document.querySelector('.products-price-inputs-grid');
        const minInput = document.querySelector('.products-filter-card input[placeholder*="Min"]');
        const maxInput = document.querySelector('.products-filter-card input[placeholder*="Max"]');
        const applyBtn = document.querySelector('.products-filter-card button[type="submit"]');
        const inStockCheckbox = document.querySelector('.products-filter-checkbox-label');

        if (sidebar && filterCard && minInput && maxInput && applyBtn) {
          const sRect = sidebar.getBoundingClientRect();
          const fcRect = filterCard.getBoundingClientRect();
          const minRect = minInput.getBoundingClientRect();
          const maxRect = maxInput.getBoundingClientRect();
          const btnRect = applyBtn.getBoundingClientRect();

          const cardFitsSidebar = fcRect.right <= sRect.right + 1.5;
          const minInputFits = minRect.right <= fcRect.right;
          const maxInputFits = maxRect.right <= fcRect.right + 1.5;
          const applyBtnFits = btnRect.right <= fcRect.right + 1.5;
          const inputsEqualWidth = Math.abs(minRect.width - maxRect.width) <= 2;

          sidebarCheck = {
            sidebarWidth: Math.round(sRect.width),
            cardWidth: Math.round(fcRect.width),
            minInputWidth: Math.round(minRect.width),
            maxInputWidth: Math.round(maxRect.width),
            applyBtnWidth: Math.round(btnRect.width),
            cardFitsSidebar,
            minInputFits,
            maxInputFits,
            applyBtnFits,
            inputsEqualWidth,
          };
        }
      } else {
        // Mobile checks
        const mobileSearchCard = document.querySelector('.products-mobile-search-card');
        const mobileToggleBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Filters'),
        );
        let mobileCardFits = false;
        if (mobileSearchCard) {
          const mRect = mobileSearchCard.getBoundingClientRect();
          mobileCardFits = mRect.right <= winInnerWidth + 1;
        }
        sidebarCheck = {
          mobileCardFits,
          mobileTogglePresent: Boolean(mobileToggleBtn),
        };
      }

      return {
        vpWidth,
        docScrollWidth,
        winInnerWidth,
        hasHorizontalScroll,
        sidebarCheck,
      };
    }, vp.width);

    auditReport.push({ viewport: vp.name, width: vp.width, ...check });

    const statusIcon = !check.hasHorizontalScroll ? '✅' : '❌';
    console.log(
      `${statusIcon} [${vp.name}] - Window: ${check.winInnerWidth}px, DocScroll: ${check.docScrollWidth}px`,
    );

    if (check.sidebarCheck) {
      if (vp.width >= 769) {
        console.log(
          `   Sidebar: ${check.sidebarCheck.sidebarWidth}px | Card: ${check.sidebarCheck.cardWidth}px | MinInput: ${check.sidebarCheck.minInputWidth}px | MaxInput: ${check.sidebarCheck.maxInputWidth}px | ApplyBtn: ${check.sidebarCheck.applyBtnWidth}px`,
        );
        console.log(
          `   Equal widths: ${check.sidebarCheck.inputsEqualWidth ? 'YES' : 'NO'} | MaxInput fits: ${check.sidebarCheck.maxInputFits ? 'YES' : 'NO'} | ApplyBtn fits: ${check.sidebarCheck.applyBtnFits ? 'YES' : 'NO'}`,
        );
      } else {
        console.log(
          `   Mobile card fits: ${check.sidebarCheck.mobileCardFits ? 'YES' : 'NO'} | Filter toggle present: ${check.sidebarCheck.mobileTogglePresent ? 'YES' : 'NO'}`,
        );
      }
    }

    // Capture visual screenshot at required widths
    if ([818, 1440, 390].includes(vp.width)) {
      const fileName = `products_${vp.width}px_fixed.png`;
      const localPath = path.join(screenshotsDir, fileName);
      const artifactPath = path.join(ARTIFACT_DIR, fileName);

      // For mobile 390px, also expand filters before capturing so mobile filters are verified visually
      if (vp.width === 390) {
        await page.evaluate(() => {
          const btn = Array.from(document.querySelectorAll('button')).find((b) =>
            b.textContent?.includes('Price & In-Stock Filters') || b.textContent?.includes('Filters'),
          );
          if (btn) btn.click();
        });
        await new Promise((r) => setTimeout(r, 300));
      }

      await page.screenshot({ path: localPath, fullPage: false });
      await page.screenshot({ path: artifactPath, fullPage: false });
      console.log(`   📸 Captured screenshot: ${fileName}`);
    }
  }

  console.log('\n======================================================');
  console.log('TASK 5: FUNCTIONAL FILTERING REGRESSION CHECKS');
  console.log('======================================================');

  // Test functional interactions at 818px (Target Viewport)
  await page.setViewport({ width: 818, height: 1024 });
  await page.goto(`${serverUrl}/products`, { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 400));

  // 1. Min and Max price filtering
  console.log('1. Testing Min and Max Price inputs & Apply Filters button...');
  await page.type('.products-filter-card input[placeholder*="Min"]', '50');
  await page.type('.products-filter-card input[placeholder*="Max"]', '200');
  await page.click('.products-filter-card button[type="submit"]');
  await new Promise((r) => setTimeout(r, 400));

  const urlWithPrice = page.url();
  const hasMinParam = urlWithPrice.includes('min_price=50');
  const hasMaxParam = urlWithPrice.includes('max_price=200');
  console.log(`   URL: ${urlWithPrice}`);
  console.log(`   min_price=50 in URL: ${hasMinParam ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`   max_price=200 in URL: ${hasMaxParam ? '✅ PASS' : '❌ FAIL'}`);

  // 2. In-stock-only filtering
  console.log('2. Testing In-stock-only checkbox...');
  await page.click('.products-filter-checkbox-label input[type="checkbox"]');
  await new Promise((r) => setTimeout(r, 400));
  const urlWithStock = page.url();
  const hasStockParam = urlWithStock.includes('in_stock=true');
  console.log(`   in_stock=true in URL: ${hasStockParam ? '✅ PASS' : '❌ FAIL'}`);

  // 3. Sorting
  console.log('3. Testing Sort dropdown...');
  await page.select('select[aria-label="Sort products"]', '-price');
  await new Promise((r) => setTimeout(r, 400));
  const urlWithSort = page.url();
  const hasSortParam = urlWithSort.includes('ordering=-price');
  console.log(`   ordering=-price in URL: ${hasSortParam ? '✅ PASS' : '❌ FAIL'}`);

  // 4. Clear Filters
  console.log('4. Testing Clear Filters button...');
  const clearBtn = await page.$('button.btn-outline-primary:has(i.fa-times)');
  if (clearBtn) {
    await clearBtn.click();
    await new Promise((r) => setTimeout(r, 400));
  } else {
    // fallback click on button with text Clear Filters
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Clear Filters'),
      );
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
  }
  const urlCleared = page.url();
  const clearedSuccess = !urlCleared.includes('min_price') && !urlCleared.includes('max_price') && !urlCleared.includes('in_stock');
  console.log(`   Filters cleared cleanly: ${clearedSuccess ? '✅ PASS' : '❌ FAIL'} (${urlCleared})`);

  try {
    // Close browser and server
    await browser.close();
    await server.close();
  } catch {}

  try {
    fs.rmSync(uniqueUserDataDir, { recursive: true, force: true });
  } catch {}

  fs.writeFileSync('scripts/products_filter_audit_results.json', JSON.stringify(auditReport, null, 2));
  console.log('\nAudit complete! Results saved to scripts/products_filter_audit_results.json');
}

main().catch(console.error);
