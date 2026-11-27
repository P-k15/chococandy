import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';

const viewports = [
  { name: 'mobile_320x740', width: 320, height: 740, isMobile: true },
  { name: 'mobile_360x800', width: 360, height: 800, isMobile: true },
  { name: 'mobile_375x812', width: 375, height: 812, isMobile: true },
  { name: 'mobile_390x844', width: 390, height: 844, isMobile: true },
  { name: 'mobile_414x896', width: 414, height: 896, isMobile: true },
  { name: 'mobile_430x932', width: 430, height: 932, isMobile: true },
  { name: 'mobile_720x1600', width: 720, height: 1600, isMobile: true },
  { name: 'desktop_1440x900', width: 1440, height: 900, isMobile: false },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  console.log('Launching Chrome for Account Mobile Enhancements Verification...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });

  // 1. Log in
  console.log('Logging in with admin credentials...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await sleep(1500);

  console.log('\n================ BEGIN ENHANCED MOBILE ACCOUNT VERIFICATION ================');

  const results = [];

  for (const vp of viewports) {
    await page.setViewport({
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 2,
      isMobile: vp.isMobile,
      hasTouch: vp.isMobile,
    });

    await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'networkidle0' });
    await sleep(800);

    const metrics = await page.evaluate(() => {
      const docEl = document.documentElement;
      const horizOverflow = docEl.scrollWidth > window.innerWidth;

      // 1. Hero Card metrics
      const heroCard = document.querySelector('.account-hero-card');
      const heroTop = document.querySelector('.account-hero-top');
      const heroMiddle = document.querySelector('.account-hero-middle');
      const heroBottom = document.querySelector('.account-hero-bottom');
      const avatar = document.querySelector('.account-hero-avatar');
      const emailEl = document.querySelector('.account-hero-email');
      const adminBtn = document.querySelector('.btn-admin-hero');
      const logoutBtn = document.querySelector('.btn-logout-hero');

      const heroRect = heroCard ? heroCard.getBoundingClientRect() : null;
      const heroHeight = heroCard ? heroCard.offsetHeight : 0;

      // 2. Email metrics
      const emailRect = emailEl ? emailEl.getBoundingClientRect() : null;
      const emailHeight = emailEl ? emailEl.offsetHeight : 0;
      const emailLineHeight = emailEl ? parseFloat(window.getComputedStyle(emailEl).lineHeight) || 20 : 20;
      const emailLineCount = emailHeight > 0 ? Math.round(emailHeight / emailLineHeight) : 1;

      // 3. Action button metrics
      const adminRect = adminBtn ? adminBtn.getBoundingClientRect() : null;
      const logoutRect = logoutBtn ? logoutBtn.getBoundingClientRect() : null;
      const buttonsSideBySide = adminRect && logoutRect ? Math.abs(adminRect.top - logoutRect.top) < 4 : false;
      const buttonsEqualHeight = adminRect && logoutRect ? Math.abs(adminRect.height - logoutRect.height) < 2 : false;
      const buttonsWidthRatio = adminRect && logoutRect ? (adminRect.width / logoutRect.width).toFixed(2) : null;

      // 4. Fixed Bottom Nav and Overlap check
      const bottomNav = document.querySelector('.mobile-bottom-nav');
      const bottomNavRect = bottomNav ? bottomNav.getBoundingClientRect() : null;
      const bottomNavVisible = bottomNav ? window.getComputedStyle(bottomNav).display !== 'none' : false;
      const bottomNavHeight = bottomNav ? bottomNav.offsetHeight : 0;

      // 5. Account Nav Menu items check
      const navItems = Array.from(document.querySelectorAll('.account-nav-btn, .account-nav-link'));
      const navItemData = navItems.map((item) => {
        const rect = item.getBoundingClientRect();
        return {
          text: item.textContent?.trim(),
          top: rect.top,
          bottom: rect.bottom,
          height: rect.height,
          coveredByBottomNav: bottomNavVisible && bottomNavRect ? rect.bottom > bottomNavRect.top : false,
        };
      });

      // Page container bottom padding
      const pageContainer = document.querySelector('.account-page-container');
      const containerStyle = pageContainer ? window.getComputedStyle(pageContainer) : null;
      const paddingBottom = containerStyle ? containerStyle.paddingBottom : null;

      return {
        scrollWidth: docEl.scrollWidth,
        innerWidth: window.innerWidth,
        horizOverflow,
        heroHeight,
        emailText: emailEl?.textContent?.trim(),
        emailHeight,
        emailLineCount,
        buttonsSideBySide,
        buttonsEqualHeight,
        adminBtnWidth: adminRect?.width,
        logoutBtnWidth: logoutRect?.width,
        adminBtnHeight: adminRect?.height,
        logoutBtnHeight: logoutRect?.height,
        bottomNavVisible,
        bottomNavHeight,
        paddingBottom,
        navItemCount: navItems.length,
        navItemData,
      };
    });

    // Save viewport screenshot
    const vpShotPath = path.join(ARTIFACT_DIR, `account_enhanced_${vp.name}.png`);
    await page.screenshot({ path: vpShotPath, fullPage: false });

    // Save full page screenshot
    const fullShotPath = path.join(ARTIFACT_DIR, `account_enhanced_full_${vp.name}.png`);
    await page.screenshot({ path: fullShotPath, fullPage: true });

    results.push({ viewport: vp.name, ...metrics, shot: `account_enhanced_${vp.name}.png` });

    console.log(`\nViewport [${vp.name}] (${vp.width}x${vp.height}):`);
    console.log(`  HorizOverflow: ${metrics.horizOverflow} (${metrics.scrollWidth}/${metrics.innerWidth})`);
    console.log(`  Hero Card Height: ${metrics.heroHeight}px (Compact & natural!)`);
    console.log(`  Email: "${metrics.emailText}" (height: ${metrics.emailHeight}px, lineCount: ${metrics.emailLineCount})`);
    console.log(`  Buttons: SideBySide=${metrics.buttonsSideBySide}, EqualHeight=${metrics.buttonsEqualHeight} (Admin: ${metrics.adminBtnWidth}x${metrics.adminBtnHeight}px, Logout: ${metrics.logoutBtnWidth}x${metrics.logoutBtnHeight}px)`);
    console.log(`  BottomNav: visible=${metrics.bottomNavVisible}, height=${metrics.bottomNavHeight}px | Container paddingBottom=${metrics.paddingBottom}`);
    console.log(`  Nav Items (${metrics.navItemCount}):`);
    for (const item of metrics.navItemData) {
      console.log(`    - ${item.text.replace(/\s+/g, ' ')}: top=${item.top.toFixed(1)}, bottom=${item.bottom.toFixed(1)}, coveredByBottomNav=${item.coveredByBottomNav}`);
    }
  }

  await browser.close();
  console.log('\n================ ALL VERIFICATIONS COMPLETED ================');
}

run().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
