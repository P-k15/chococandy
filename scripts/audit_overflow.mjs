import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const VIEWPORTS = [
  { name: 'Large desktop', width: 1920, height: 1080 },
  { name: 'Standard desktop', width: 1440, height: 900 },
  { name: 'Laptop', width: 1366, height: 768 },
  { name: 'Small laptop', width: 1024, height: 768 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Mobile 430', width: 430, height: 932 },
  { name: 'Mobile 390', width: 390, height: 844 },
  { name: 'Small mobile 360', width: 360, height: 800 },
  { name: 'Narrow mobile 320', width: 320, height: 700 },
];

const ROUTES = [
  { name: 'Home', path: '/' },
  { name: 'Products', path: '/products' },
  { name: 'Events', path: '/events' },
  { name: 'Cart', path: '/cart' },
  { name: 'Wishlist', path: '/wishlist' },
  { name: 'Checkout', path: '/checkout' },
  { name: 'Orders', path: '/orders' },
  { name: 'Login', path: '/login' },
  { name: 'Register', path: '/register' },
  { name: 'ForgotPassword', path: '/forgot-password' },
  { name: 'SelectStore', path: '/select-store' },
  { name: 'AdminOverview', path: '/admin-overview' },
];

async function run() {
  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
  });

  const page = await browser.newPage();
  const results = [];
  let totalTests = 0;
  let passCount = 0;
  let failCount = 0;

  for (const route of ROUTES) {
    console.log(`\nAuditing route: ${route.name} (${route.path})`);
    for (const vp of VIEWPORTS) {
      totalTests++;
      await page.setViewport({ width: vp.width, height: vp.height });
      await page.goto(`http://localhost:5173${route.path}`, { waitUntil: 'networkidle2' }).catch(() => {});
      await new Promise(r => setTimeout(r, 350));

      const overflowData = await page.evaluate(() => {
        const docScrollWidth = document.documentElement.scrollWidth;
        const bodyScrollWidth = document.body.scrollWidth;
        const winInnerWidth = window.innerWidth;
        const overflows = docScrollWidth > winInnerWidth || bodyScrollWidth > winInnerWidth;

        let offending = [];
        if (overflows) {
          const all = document.querySelectorAll('*');
          for (const el of all) {
            const rect = el.getBoundingClientRect();
            if (rect.right > winInnerWidth + 1) {
              const tag = el.tagName.toLowerCase();
              const cls = el.className ? `.${String(el.className).trim().split(/\s+/).join('.')}` : '';
              const id = el.id ? `#${el.id}` : '';
              offending.push({
                selector: `${tag}${id}${cls}`.slice(0, 100),
                rectRight: Math.round(rect.right),
                width: Math.round(rect.width),
                scrollWidth: el.scrollWidth,
              });
            }
          }
        }

        return {
          overflows,
          winInnerWidth,
          docScrollWidth,
          bodyScrollWidth,
          offending: offending.slice(0, 5),
        };
      });

      results.push({
        route: route.name,
        path: route.path,
        viewport: vp.name,
        width: vp.width,
        ...overflowData,
      });

      if (overflowData.overflows) {
        failCount++;
        console.log(`  ❌ [${vp.name} (${vp.width}px)] OVERFLOW! doc: ${overflowData.docScrollWidth}px, win: ${overflowData.winInnerWidth}px`);
        for (const off of overflowData.offending) {
          console.log(`     -> ${off.selector} (right: ${off.rectRight}px, width: ${off.width}px)`);
        }
      } else {
        passCount++;
        console.log(`  ✅ [${vp.name} (${vp.width}px)] OK (doc: ${overflowData.docScrollWidth}px)`);
      }

      // Capture representative screenshots for critical pages
      if (['Home', 'Products', 'Events'].includes(route.name) && [1440, 768, 390].includes(vp.width)) {
        const label = vp.width === 1440 ? 'desktop' : vp.width === 768 ? 'tablet' : 'mobile';
        const imgName = `${route.name.toLowerCase()}_${label}_fixed.png`;
        await page.screenshot({ path: path.join(screenshotsDir, imgName), fullPage: false });
      }
    }
  }

  await browser.close();

  console.log(`\n======================================================`);
  console.log(`AUDIT SUMMARY: ${passCount}/${totalTests} Passed (${failCount} Failed)`);
  console.log(`======================================================\n`);

  fs.writeFileSync('scripts/fixed_overflow_results.json', JSON.stringify(results, null, 2));
}

run().catch(console.error);
