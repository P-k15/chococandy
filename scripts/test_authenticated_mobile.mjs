import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  // 1. Log in on mobile
  console.log('Navigating to login page...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await sleep(1500);

  // 2. Test Account page on mobile
  console.log('Navigating to /account?tab=profile...');
  await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'networkidle0' });
  await sleep(1000);

  const accountMetrics = await page.evaluate(() => {
    const docEl = document.documentElement;
    const bottomNav = document.querySelector('.mobile-bottom-nav');
    const bottomNavVisible = bottomNav ? window.getComputedStyle(bottomNav).display !== 'none' : false;
    const activeItem = bottomNav ? bottomNav.querySelector('.mobile-nav-item.active span')?.textContent : null;
    return {
      scrollWidth: docEl.scrollWidth,
      innerWidth: window.innerWidth,
      hasHorizScroll: docEl.scrollWidth > window.innerWidth,
      bottomNavVisible,
      activeItem,
    };
  });

  console.log('Account Page Mobile Metrics:', accountMetrics);
  const accountShot = path.join(ARTIFACT_DIR, 'authenticated_mobile_390x844_account.png');
  await page.screenshot({ path: accountShot, fullPage: true });
  console.log(`Saved screenshot: ${accountShot}`);

  // 3. Test Events page on mobile
  console.log('Navigating to /events...');
  await page.goto(`${BASE_URL}/events`, { waitUntil: 'networkidle0' });
  await sleep(1000);

  const eventsMetrics = await page.evaluate(() => {
    const docEl = document.documentElement;
    const bottomNav = document.querySelector('.mobile-bottom-nav');
    const bottomNavVisible = bottomNav ? window.getComputedStyle(bottomNav).display !== 'none' : false;
    const activeItem = bottomNav ? bottomNav.querySelector('.mobile-nav-item.active span')?.textContent : null;
    return {
      scrollWidth: docEl.scrollWidth,
      innerWidth: window.innerWidth,
      hasHorizScroll: docEl.scrollWidth > window.innerWidth,
      bottomNavVisible,
      activeItem,
    };
  });

  console.log('Events Page Mobile Metrics:', eventsMetrics);
  const eventsShot = path.join(ARTIFACT_DIR, 'authenticated_mobile_390x844_events.png');
  await page.screenshot({ path: eventsShot, fullPage: true });
  console.log(`Saved screenshot: ${eventsShot}`);

  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
