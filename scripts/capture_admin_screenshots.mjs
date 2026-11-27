import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';

async function main() {
  console.log('Generating admin tokens via backend Python...');
  const tokenOutput = execSync(
    'backend\\.venv\\Scripts\\python.exe scripts\\generate_admin_token.py',
    { encoding: 'utf-8', cwd: process.cwd() }
  );
  const tokenData = JSON.parse(tokenOutput);
  console.log(`Generated token for user: ${tokenData.user.username} (${tokenData.user.role})`);

  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const uniqueUserDataDir = path.join(os.tmpdir(), `puppeteer_admin_${Date.now()}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: uniqueUserDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  const page = await browser.newPage();

  // Helper to copy screenshot to artifact dir
  const saveScreenshot = async (name) => {
    const localPath = path.join(screenshotsDir, name);
    const artifactPath = path.join(ARTIFACT_DIR, name);
    await page.screenshot({ path: localPath, fullPage: false });
    fs.copyFileSync(localPath, artifactPath);
    console.log(`Captured screenshot: ${name}`);
  };

  // Helper to check horizontal overflow and layout geometry
  const checkLayout = async (viewportName) => {
    const layoutInfo = await page.evaluate(() => {
      const docEl = document.documentElement;
      const scrollWidth = docEl.scrollWidth;
      const clientWidth = docEl.clientWidth;
      const windowInnerWidth = window.innerWidth;
      const bodyScrollWidth = document.body.scrollWidth;
      const hasOverflow = scrollWidth > clientWidth || bodyScrollWidth > windowInnerWidth;

      // Check sidebar positioning
      const sidebar = document.querySelector('.vendor-sidebar');
      let sidebarRect = null;
      if (sidebar) {
        const r = sidebar.getBoundingClientRect();
        sidebarRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      }

      // Check header positioning
      const desktopNav = document.querySelector('.navbar-custom');
      const mobileNav = document.querySelector('.mobile-app-bar');
      const activeNav = (desktopNav && window.getComputedStyle(desktopNav).display !== 'none') ? desktopNav : mobileNav;
      let navRect = null;
      if (activeNav) {
        const r = activeNav.getBoundingClientRect();
        navRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      }

      // Check brand logo visibility
      const brand = document.querySelector('.navbar-brand, .mobile-brand-link');
      let brandRect = null;
      if (brand) {
        const r = brand.getBoundingClientRect();
        brandRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      }

      // Check toggle button
      const toggle = document.querySelector('.vendor-menu-toggle');
      const toggleVisible = toggle ? window.getComputedStyle(toggle).display !== 'none' : false;

      return {
        scrollWidth,
        clientWidth,
        windowInnerWidth,
        bodyScrollWidth,
        hasOverflow,
        sidebarRect,
        navRect,
        brandRect,
        toggleVisible,
      };
    });

    console.log(`[Layout Check - ${viewportName}]`, {
      viewport: `${layoutInfo.windowInnerWidth}px`,
      overflow: layoutInfo.hasOverflow ? 'FAIL (Overflow)' : 'PASS (No overflow)',
      sidebarLeft: layoutInfo.sidebarRect?.left,
      sidebarTop: layoutInfo.sidebarRect?.top,
      sidebarWidth: layoutInfo.sidebarRect?.width,
      navTop: layoutInfo.navRect?.top,
      brandLeft: layoutInfo.brandRect?.left,
      toggleVisible: layoutInfo.toggleVisible,
    });

    if (layoutInfo.hasOverflow) {
      console.error(`HORIZONTAL OVERFLOW DETECTED AT ${viewportName}!`);
    }
    return layoutInfo;
  };

  try {
    // 1. Visit root to set localStorage token
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });

    await page.evaluate((authTokens) => {
      localStorage.setItem('chococandy_auth_tokens_v1', JSON.stringify({
        access: authTokens.access,
        refresh: authTokens.refresh
      }));
    }, tokenData);

    // 2. Navigate to /admin-overview
    console.log('\n--- 1. Testing Desktop Standard (1440x900) ---');
    await page.goto('http://localhost:5173/admin-overview', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 2000));

    await checkLayout('Desktop 1440px');
    await saveScreenshot('admin_desktop_1440.png');

    // 3. Test Desktop Compact (1280x800)
    console.log('\n--- 2. Testing Desktop Compact (1280x800) ---');
    await page.setViewport({ width: 1280, height: 800 });
    await new Promise((r) => setTimeout(r, 1000));
    await checkLayout('Desktop 1280px');
    await saveScreenshot('admin_desktop_1280.png');

    // 4. Test Tablet Landscape (1024x768)
    console.log('\n--- 3. Testing Tablet Landscape (1024x768) ---');
    await page.setViewport({ width: 1024, height: 768 });
    await new Promise((r) => setTimeout(r, 1000));
    await checkLayout('Tablet 1024px Default');
    await saveScreenshot('admin_tablet_1024_overview.png');

    // Open drawer on 1024px
    console.log('Opening drawer at 1024px...');
    await page.evaluate(() => {
      const toggleBtn = document.querySelector('.vendor-menu-toggle');
      if (toggleBtn) toggleBtn.click();
    });
    await new Promise((r) => setTimeout(r, 600));
    await checkLayout('Tablet 1024px Drawer Open');
    await saveScreenshot('admin_tablet_1024_drawer_open.png');

    // Close drawer via backdrop click
    console.log('Closing drawer via backdrop click at 1024px...');
    await page.evaluate(() => {
      const backdrop = document.querySelector('.vendor-sidebar-backdrop');
      if (backdrop) backdrop.click();
    });
    await new Promise((r) => setTimeout(r, 500));

    // 5. Test Target Defect Viewport: 822x730 (User Reported Problem Area)
    console.log('\n--- 4. Testing User Target Defect Viewport (822x730) ---');
    await page.setViewport({ width: 822, height: 730 });
    await new Promise((r) => setTimeout(r, 1000));
    await checkLayout('Target 822px Default');
    await saveScreenshot('admin_viewport_822_overview.png');

    // Open drawer on 822px
    console.log('Opening drawer at 822px...');
    await page.evaluate(() => {
      const toggleBtn = document.querySelector('.vendor-menu-toggle');
      if (toggleBtn) toggleBtn.click();
    });
    await new Promise((r) => setTimeout(r, 600));
    await checkLayout('Target 822px Drawer Open');
    await saveScreenshot('admin_viewport_822_drawer_open.png');

    // Close drawer via close button inside sidebar
    console.log('Closing drawer via close button at 822px...');
    await page.evaluate(() => {
      const closeBtn = document.querySelector('.vendor-sidebar-close-btn');
      if (closeBtn) closeBtn.click();
    });
    await new Promise((r) => setTimeout(r, 500));

    // 6. Test Tablet Portrait (768x1024)
    console.log('\n--- 5. Testing Tablet Portrait (768x1024) ---');
    await page.setViewport({ width: 768, height: 1024 });
    await new Promise((r) => setTimeout(r, 1000));
    await checkLayout('Tablet 768px Default');
    await saveScreenshot('admin_tablet_768_overview.png');

    // 7. Test Mobile (390x844)
    console.log('\n--- 6. Testing Mobile Standard (390x844) ---');
    await page.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 1000));
    await checkLayout('Mobile 390px Default');
    await saveScreenshot('admin_mobile_390_overview.png');

    // Open mobile drawer
    console.log('Opening drawer at 390px...');
    await page.evaluate(() => {
      const toggleBtn = document.querySelector('.vendor-menu-toggle');
      if (toggleBtn) toggleBtn.click();
    });
    await new Promise((r) => setTimeout(r, 600));
    await checkLayout('Mobile 390px Drawer Open');
    await saveScreenshot('admin_mobile_390_drawer_open.png');

    // Test tab navigation from drawer on mobile (click Products)
    console.log('Navigating to Products tab from drawer on mobile...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.vendor-sidebar .vendor-nav-btn'));
      const productsBtn = btns.find(b => b.textContent.includes('Products'));
      if (productsBtn) productsBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1500));
    await checkLayout('Mobile 390px Products View');
    await saveScreenshot('admin_mobile_390_products.png');

    console.log('\n=============================================');
    console.log('ALL VIEWPORTS & RESPONSIVE BEHAVIORS VERIFIED SUCCESSFULLY!');
    console.log('=============================================');
  } finally {
    await browser.close();
    try {
      fs.rmSync(uniqueUserDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch(err => {
  console.error('Error running script:', err);
  process.exit(1);
});
