import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';

const viewports = [
  { name: 'mobile_270x600', width: 270, height: 600 },
  { name: 'mobile_320x640', width: 320, height: 640 },
  { name: 'mobile_360x800', width: 360, height: 800 },
  { name: 'mobile_375x812', width: 375, height: 812 },
  { name: 'mobile_390x844', width: 390, height: 844 },
  { name: 'mobile_414x896', width: 414, height: 896 },
  { name: 'mobile_430x932', width: 430, height: 932 },
  { name: 'desktop_1440x900', width: 1440, height: 900 },
];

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
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });

  // 1. Log in
  console.log('Logging in with Piyush Waghmare admin credentials...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await sleep(1500);

  console.log('\n================ BEGIN ACCOUNT RESPONSIVE SUITE ================');

  for (const vp of viewports) {
    await page.setViewport({
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 2,
      isMobile: vp.width <= 768,
      hasTouch: vp.width <= 768,
    });

    await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'networkidle0' });
    await sleep(800);

    const metrics = await page.evaluate(() => {
      const docEl = document.documentElement;
      const horizOverflow = docEl.scrollWidth > window.innerWidth;

      // Title & Action buttons check
      const title = document.querySelector('.account-panel-title');
      const refreshBtn = document.querySelector('.account-panel-header-actions button:first-child');
      const editBtn = document.getElementById('editProfileBtn');
      const headerBox = document.querySelector('.account-panel-header');

      // Hero summary card check
      const heroCard = document.querySelector('.account-hero-card');
      const heroUser = document.querySelector('.account-hero-user');
      const adminBtn = document.querySelector('.btn-admin-hero');
      const logoutBtn = document.querySelector('.btn-logout-hero');

      // Profile cards check
      const detailCards = document.querySelectorAll('.profile-detail-card');
      const emailCard = detailCards[1];
      const emailValue = emailCard ? emailCard.querySelector('.profile-detail-value') : null;

      const isOverflowing = (el) => el ? el.scrollWidth > el.clientWidth : false;

      return {
        scrollWidth: docEl.scrollWidth,
        innerWidth: window.innerWidth,
        horizOverflow,
        titleText: title?.textContent?.trim(),
        titleHeight: title?.offsetHeight,
        headerFlexDir: headerBox ? window.getComputedStyle(headerBox).flexDirection : null,
        refreshVisible: !!refreshBtn && refreshBtn.offsetParent !== null,
        editVisible: !!editBtn && editBtn.offsetParent !== null,
        heroCardPad: heroCard ? window.getComputedStyle(heroCard).padding : null,
        adminBtnVisible: !!adminBtn && adminBtn.offsetParent !== null,
        logoutBtnVisible: !!logoutBtn && logoutBtn.offsetParent !== null,
        emailOverflows: isOverflowing(emailValue),
        emailCardOverflows: isOverflowing(emailCard),
        cardCount: detailCards.length,
      };
    });

    console.log(`\nViewport [${vp.name}] (${vp.width}x${vp.height}):`);
    console.log(`  HorizOverflow: ${metrics.horizOverflow} (${metrics.scrollWidth}/${metrics.innerWidth})`);
    console.log(`  Title: "${metrics.titleText}" (height: ${metrics.titleHeight}px, headerFlex: ${metrics.headerFlexDir})`);
    console.log(`  Buttons Visible: Refresh=${metrics.refreshVisible}, Edit=${metrics.editVisible}`);
    console.log(`  Hero Buttons: Admin=${metrics.adminBtnVisible}, Logout=${metrics.logoutBtnVisible} (Pad: ${metrics.heroCardPad})`);
    console.log(`  Cards (${metrics.cardCount}): emailOverflows=${metrics.emailOverflows}, emailCardOverflows=${metrics.emailCardOverflows}`);

    const shotName = `account_${vp.name}.png`;
    const shotPath = path.join(ARTIFACT_DIR, shotName);
    await page.screenshot({ path: shotPath, fullPage: true });
    console.log(`  Saved screenshot: ${shotName}`);
  }

  await browser.close();
  console.log('\n================ ALL ACCOUNT RESPONSIVE TESTS COMPLETED ================');
}

run().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
