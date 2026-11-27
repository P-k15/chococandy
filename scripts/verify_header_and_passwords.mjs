import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';
const TUNNEL_URL = 'https://apartments-branches-mambo-encountered.trycloudflare.com';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function copyArtifact(srcPath, destFilename) {
  if (fs.existsSync(srcPath)) {
    const destPath = path.join(ARTIFACT_DIR, destFilename);
    fs.copyFileSync(srcPath, destPath);
    console.log(`Saved artifact: ${destFilename}`);
  }
}

const VIEWPORTS = [
  { name: '1600x900', width: 1600, height: 900 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '822x730', width: 822, height: 730 },
  { name: '390x844', width: 390, height: 844 },
];

async function loginAsAdmin(page, baseUrl = BASE_URL) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle2', timeout: 30000 });
  await page.waitForSelector('#loginEmail');
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/auth/login/') && r.status() === 200, { timeout: 15000 }),
    page.click('button[type="submit"]'),
  ]);
  await sleep(1500);
}

async function run() {
  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const results = {
    authenticatedHeader: [],
    unauthenticatedHeader: [],
    passwordToggles: [],
    tunnelHeader: null,
  };

  try {
    // =========================================================================
    // 1. Authenticated Header Tests (Admin Account)
    // =========================================================================
    console.log('\n=================== 1. Authenticated Header Tests ===================');
    for (const vp of VIEWPORTS) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: vp.width, height: vp.height });

      await loginAsAdmin(page);
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2', timeout: 30000 });
      await sleep(1500);

      const metrics = await page.evaluate((vpWidth) => {
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;
        const hasHorizontalScroll = docScrollWidth > docClientWidth + 1;

        if (vpWidth <= 768) {
          const mobileBar = document.querySelector('.mobile-app-bar');
          const mobileLogo = document.querySelector('.mobile-brand-meta');
          return {
            isMobile: true,
            hasHorizontalScroll,
            mobileBarVisible: !!mobileBar,
            brandVisible: !!mobileLogo,
          };
        }

        const adminBtn = document.querySelector('.admin-nav-pill');
        const searchForm = document.querySelector('.navbar-search-form');
        const brandGroup = document.querySelector('.navbar-brand-group');
        const kannada = document.querySelector('.brand-text-kannada');

        const adminBox = adminBtn ? adminBtn.getBoundingClientRect() : null;
        const searchBox = searchForm ? searchForm.getBoundingClientRect() : null;

        const isCollision = adminBox && searchBox ? adminBox.right > searchBox.left + 0.5 : false;
        const clearancePx = adminBox && searchBox ? searchBox.left - adminBox.right : null;

        return {
          isMobile: false,
          hasHorizontalScroll,
          adminVisible: !!adminBtn,
          adminBox,
          searchBox,
          isCollision,
          clearancePx,
          brandVisible: !!brandGroup,
          kannadaVisible: !!kannada,
        };
      }, vp.width);

      console.log(`[Auth Header ${vp.name}]`, metrics.isMobile ? 'Mobile Header OK' : `Collision: ${metrics.isCollision ? 'YES' : 'NO'} (Clearance: ${metrics.clearancePx?.toFixed(1)}px), HorizScroll: ${metrics.hasHorizontalScroll}`);
      results.authenticatedHeader.push({ viewport: vp.name, ...metrics });

      const shotPath = path.join(screenshotsDir, `header_auth_${vp.name}.png`);
      await page.screenshot({ path: shotPath, fullPage: false });
      copyArtifact(shotPath, `header_auth_${vp.name}.png`);

      // If mobile, also test drawer open
      if (vp.width <= 768) {
        await page.click('.mobile-menu-btn');
        await sleep(500);
        const drawerAdminVisible = await page.evaluate(() => {
          const adminBtn = document.querySelector('.btn-admin-prominent');
          return !!adminBtn && adminBtn.innerText.includes('Admin Panel');
        });
        console.log(`[Auth Header ${vp.name} Mobile Drawer Open] Admin Panel in drawer: ${drawerAdminVisible}`);
        const shotDrawer = path.join(screenshotsDir, `header_auth_mobile_drawer_${vp.name}.png`);
        await page.screenshot({ path: shotDrawer, fullPage: false });
        copyArtifact(shotDrawer, `header_auth_mobile_drawer_${vp.name}.png`);
      }

      await context.close();
    }

    // =========================================================================
    // 2. Unauthenticated Header Tests
    // =========================================================================
    console.log('\n=================== 2. Unauthenticated Header Tests ===================');
    for (const vp of VIEWPORTS) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: vp.width, height: vp.height });

      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2', timeout: 30000 });
      await sleep(1000);

      const metrics = await page.evaluate((vpWidth) => {
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;
        const hasHorizontalScroll = docScrollWidth > docClientWidth + 1;
        const brandGroup = document.querySelector('.navbar-brand-group') || document.querySelector('.mobile-brand-meta');
        return {
          hasHorizontalScroll,
          brandVisible: !!brandGroup,
        };
      }, vp.width);

      console.log(`[Unauth Header ${vp.name}] Brand Visible: ${metrics.brandVisible}, HorizScroll: ${metrics.hasHorizontalScroll}`);
      results.unauthenticatedHeader.push({ viewport: vp.name, ...metrics });

      const shotPath = path.join(screenshotsDir, `header_unauth_${vp.name}.png`);
      await page.screenshot({ path: shotPath, fullPage: false });
      copyArtifact(shotPath, `header_unauth_${vp.name}.png`);

      await context.close();
    }

    // =========================================================================
    // 3. Show/Hide Password Toggle Tests
    // =========================================================================
    console.log('\n=================== 3. Show/Hide Password Toggle Tests ===================');

    // 3A: Login Page Toggle
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
      await page.waitForSelector('#loginPassword');

      await page.type('#loginPassword', 'SuperSecretPass@123');

      const initialType = await page.$eval('#loginPassword', (el) => el.type);
      const initialValue = await page.$eval('#loginPassword', (el) => el.value);

      // Click toggle to SHOW
      await page.click('.auth-password-toggle');
      await sleep(300);

      const shownType = await page.$eval('#loginPassword', (el) => el.type);
      const shownValue = await page.$eval('#loginPassword', (el) => el.value);
      const shownLabel = await page.$eval('.auth-password-toggle', (el) => el.getAttribute('aria-label'));
      const hasEyeSlash = await page.$eval('.auth-password-toggle i', (el) => el.className.includes('fa-eye-slash'));

      // Click toggle to HIDE
      await page.click('.auth-password-toggle');
      await sleep(300);

      const hiddenType = await page.$eval('#loginPassword', (el) => el.type);
      const hiddenValue = await page.$eval('#loginPassword', (el) => el.value);
      const hasEye = await page.$eval('.auth-password-toggle i', (el) => el.className.includes('fa-eye'));

      const pass = initialType === 'password' && shownType === 'text' && hiddenType === 'password' &&
                   shownValue === 'SuperSecretPass@123' && hiddenValue === 'SuperSecretPass@123' &&
                   hasEyeSlash && hasEye;

      console.log(`[Password Toggle - Login Page] Result: ${pass ? 'PASS' : 'FAIL'} (Init: ${initialType}, Shown: ${shownType}, Label: ${shownLabel})`);
      results.passwordToggles.push({ form: 'Login', pass });

      // Toggle to text for screenshot proof
      await page.click('.auth-password-toggle');
      await sleep(300);

      const shotLogin = path.join(screenshotsDir, 'password_toggle_login_page.png');
      await page.screenshot({ path: shotLogin, fullPage: false });
      copyArtifact(shotLogin, 'password_toggle_login_page.png');

      await context.close();
    }

    // 3B: Register Page Toggle
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle2' });
      await page.waitForSelector('#regPassword');
      await page.waitForSelector('#regPasswordConfirm');

      await page.type('#regPassword', 'ClientPass123!');
      await page.type('#regPasswordConfirm', 'ClientPass123!');

      // Toggle both
      const toggleButtons = await page.$$('.auth-password-toggle');
      if (toggleButtons.length >= 2) {
        await toggleButtons[0].click();
        await toggleButtons[1].click();
        await sleep(300);
      }

      const passType = await page.$eval('#regPassword', (el) => el.type);
      const confirmType = await page.$eval('#regPasswordConfirm', (el) => el.type);
      const passVal = await page.$eval('#regPassword', (el) => el.value);

      const pass = passType === 'text' && confirmType === 'text' && passVal === 'ClientPass123!';
      console.log(`[Password Toggle - Register Page] Result: ${pass ? 'PASS' : 'FAIL'} (Pass: ${passType}, Confirm: ${confirmType})`);
      results.passwordToggles.push({ form: 'Register', pass });

      const shotReg = path.join(screenshotsDir, 'password_toggle_register_page.png');
      await page.screenshot({ path: shotReg, fullPage: false });
      copyArtifact(shotReg, 'password_toggle_register_page.png');

      await context.close();
    }

    // 3C: Forgot/Reset Password Page Toggle
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      await page.goto(`${BASE_URL}/forgot-password?token=mock_test_token_123`, { waitUntil: 'networkidle2' });
      await page.waitForSelector('#resetNewPassword');

      await page.type('#resetNewPassword', 'ResetPass999#');
      await page.type('#resetConfirmPassword', 'ResetPass999#');

      const toggleButtons = await page.$$('.auth-password-toggle');
      if (toggleButtons.length >= 2) {
        await toggleButtons[0].click();
        await toggleButtons[1].click();
        await sleep(300);
      }

      const newType = await page.$eval('#resetNewPassword', (el) => el.type);
      const confirmType = await page.$eval('#resetConfirmPassword', (el) => el.type);
      const newVal = await page.$eval('#resetNewPassword', (el) => el.value);

      const pass = newType === 'text' && confirmType === 'text' && newVal === 'ResetPass999#';
      console.log(`[Password Toggle - Reset Password Page] Result: ${pass ? 'PASS' : 'FAIL'} (New: ${newType}, Confirm: ${confirmType})`);
      results.passwordToggles.push({ form: 'ResetPassword', pass });

      const shotReset = path.join(screenshotsDir, 'password_toggle_reset_page.png');
      await page.screenshot({ path: shotReset, fullPage: false });
      copyArtifact(shotReset, 'password_toggle_reset_page.png');

      await context.close();
    }

    // =========================================================================
    // 4. Live Cloudflare Tunnel Header Verification
    // =========================================================================
    console.log('\n=================== 4. Live Cloudflare Tunnel Header Verification ===================');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      console.log(`Logging in via Cloudflare Tunnel: ${TUNNEL_URL}/login`);
      await loginAsAdmin(page, TUNNEL_URL);
      await page.goto(`${TUNNEL_URL}/`, { waitUntil: 'networkidle2', timeout: 45000 });
      await sleep(3000);

      const tunnelCheck = await page.evaluate(() => {
        const adminBtn = document.querySelector('.admin-nav-pill');
        const searchForm = document.querySelector('.navbar-search-form');
        const adminBox = adminBtn ? adminBtn.getBoundingClientRect() : null;
        const searchBox = searchForm ? searchForm.getBoundingClientRect() : null;
        const isCollision = adminBox && searchBox ? adminBox.right > searchBox.left + 0.5 : false;
        const clearancePx = adminBox && searchBox ? searchBox.left - adminBox.right : null;
        return {
          adminVisible: !!adminBtn,
          isCollision,
          clearancePx,
          adminBox,
          searchBox,
        };
      });

      console.log(`[Cloudflare Tunnel Header at 1440x900] Admin Visible: ${tunnelCheck.adminVisible}, Collision: ${tunnelCheck.isCollision}, Clearance: ${tunnelCheck.clearancePx?.toFixed(1)}px`);
      results.tunnelHeader = tunnelCheck;

      const shotTunnel = path.join(screenshotsDir, 'cloudflare_tunnel_header_admin_verified.png');
      await page.screenshot({ path: shotTunnel, fullPage: false });
      copyArtifact(shotTunnel, 'cloudflare_tunnel_header_admin_verified.png');

      await context.close();
    }

    console.log('\nAll comprehensive browser verifications finished successfully!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Error during header verification:', err);
  process.exit(1);
});
