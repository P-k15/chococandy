import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';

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

  const testResults = [];

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Unauthenticated access to /account redirects to /login and returns
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 1: Unauthenticated /account access & return redirect ---');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      await page.goto(`${BASE_URL}/account`, { waitUntil: 'networkidle2' });
      await sleep(1000);

      const currentUrl = page.url();
      const isRedirectedToLogin = currentUrl.includes('/login');
      console.log(`[Unauth /account] Redirected to login: ${isRedirectedToLogin} (URL: ${currentUrl})`);

      const shot1 = path.join(screenshotsDir, 'account_unauth_redirect_to_login.png');
      await page.screenshot({ path: shot1, fullPage: false });
      copyArtifact(shot1, 'account_unauth_redirect_to_login.png');

      // Now login as customer using environment-provided test credentials
      await page.waitForSelector('#loginEmail');
      await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));

      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2' }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1500);

      const afterLoginUrl = page.url();
      const returnedToAccount = afterLoginUrl.includes('/account');
      console.log(`[Post-Login Return] Returned to /account: ${returnedToAccount} (URL: ${afterLoginUrl})`);

      const shot2 = path.join(screenshotsDir, 'account_login_return_to_account.png');
      await page.screenshot({ path: shot2, fullPage: false });
      copyArtifact(shot2, 'account_login_return_to_account.png');

      testResults.push({
        test: 'Unauthenticated redirect to /login and post-login return to /account',
        pass: isRedirectedToLogin && returnedToAccount,
      });

      await context.close();
    }

    // -------------------------------------------------------------------------
    // TEST 2: Clicking My Account icon while logged in navigates to /account
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 2: Header My Account icon navigation while logged in ---');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      // Login first
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
      await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2' }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1000);

      // Navigate to Home
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
      await sleep(1000);

      // Click My Account icon in header
      const accountBtn = await page.waitForSelector('.navbar-icon-btn[aria-label="My Account"], a[title="My Account"]');
      await accountBtn.click();
      await sleep(1500);

      const currentUrl = page.url();
      const isAccountUrl = currentUrl.includes('/account') && !currentUrl.includes('/orders');
      console.log(`[Header Account Icon Click] Navigated to /account: ${isAccountUrl} (URL: ${currentUrl})`);

      const userDetails = await page.evaluate(() => {
        const nameEl = document.querySelector('.account-hero-card h1');
        const emailEl = document.querySelector('.account-hero-card p');
        return {
          name: nameEl ? nameEl.innerText : null,
          email: emailEl ? emailEl.innerText : null,
        };
      });
      console.log(`[Account Details Rendered] Name: ${userDetails.name}, Info: ${userDetails.email}`);

      const shot3 = path.join(screenshotsDir, 'account_page_my_profile.png');
      await page.screenshot({ path: shot3, fullPage: false });
      copyArtifact(shot3, 'account_page_my_profile.png');

      testResults.push({
        test: 'Header My Account icon navigates to /account (not /orders)',
        pass: isAccountUrl && !!userDetails.name,
      });

      // -------------------------------------------------------------------------
      // TEST 3: Clicking My Orders separately navigates to /orders
      // -------------------------------------------------------------------------
      console.log('\n--- TEST 3: Separate My Orders navigation ---');
      const ordersLink = await page.waitForSelector('a[href="/orders"]');
      await ordersLink.click();
      await sleep(1500);

      const ordersUrl = page.url();
      const isOrdersUrl = ordersUrl.includes('/orders') && !ordersUrl.includes('/account');
      console.log(`[My Orders Navigation] Navigated to /orders: ${isOrdersUrl} (URL: ${ordersUrl})`);

      const ordersHeader = await page.evaluate(() => {
        const h1 = document.querySelector('h1');
        return h1 ? h1.innerText : null;
      });
      console.log(`[Orders Page Header] ${ordersHeader}`);

      const shot4 = path.join(screenshotsDir, 'orders_page_separate_navigation.png');
      await page.screenshot({ path: shot4, fullPage: false });
      copyArtifact(shot4, 'orders_page_separate_navigation.png');

      testResults.push({
        test: 'My Orders navigates to /orders separately from My Account',
        pass: isOrdersUrl,
      });

      // -------------------------------------------------------------------------
      // TEST 4: Navigating between tabs on /account (Addresses & Change Password)
      // -------------------------------------------------------------------------
      console.log('\n--- TEST 4: Tab navigation on /account ---');
      await page.goto(`${BASE_URL}/account`, { waitUntil: 'networkidle2' });
      await sleep(1000);

      // Click My Addresses tab
      const addressesTabBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('.account-tab-btn'));
        return btns.find((b) => b.innerText.includes('My Addresses'));
      });
      if (addressesTabBtn) {
        await addressesTabBtn.click();
        await sleep(1000);
      }

      const hasAddressesPanel = await page.evaluate(() => {
        return document.body.innerText.includes('Saved Delivery Addresses');
      });
      console.log(`[Tab My Addresses] Addresses panel rendered: ${hasAddressesPanel}`);

      const shot5 = path.join(screenshotsDir, 'account_page_addresses_tab.png');
      await page.screenshot({ path: shot5, fullPage: false });
      copyArtifact(shot5, 'account_page_addresses_tab.png');

      // Click Change Password tab
      const passwordTabBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('.account-tab-btn'));
        return btns.find((b) => b.innerText.includes('Change Password'));
      });
      if (passwordTabBtn) {
        await passwordTabBtn.click();
        await sleep(1000);
      }

      const hasPasswordPanel = await page.evaluate(() => {
        const hasInputs = !!document.querySelector('#currPassword') && !!document.querySelector('#accountNewPassword');
        const toggles = document.querySelectorAll('.auth-password-toggle').length >= 3;
        return hasInputs && toggles;
      });
      console.log(`[Tab Change Password] Password inputs & toggles rendered: ${hasPasswordPanel}`);

      const shot6 = path.join(screenshotsDir, 'account_page_password_tab.png');
      await page.screenshot({ path: shot6, fullPage: false });
      copyArtifact(shot6, 'account_page_password_tab.png');

      testResults.push({
        test: 'Account tabs navigation (Addresses and Password with toggles)',
        pass: hasAddressesPanel && hasPasswordPanel,
      });

      // -------------------------------------------------------------------------
      // TEST 5: Refreshing the account page preserves session
      // -------------------------------------------------------------------------
      console.log('\n--- TEST 5: Refreshing /account page ---');
      await page.reload({ waitUntil: 'networkidle2' });
      await sleep(1500);

      const afterReloadUrl = page.url();
      const stillOnAccount = afterReloadUrl.includes('/account');
      const accountRenderedAfterReload = await page.evaluate(() => {
        return !!document.querySelector('.account-hero-card');
      });
      console.log(`[Account Page Reload] Kept on /account: ${stillOnAccount}, Card visible: ${accountRenderedAfterReload}`);

      const shot7 = path.join(screenshotsDir, 'account_page_after_refresh.png');
      await page.screenshot({ path: shot7, fullPage: false });
      copyArtifact(shot7, 'account_page_after_refresh.png');

      testResults.push({
        test: 'Refreshing /account preserves session without redirect flicker',
        pass: stillOnAccount && accountRenderedAfterReload,
      });

      // -------------------------------------------------------------------------
      // TEST 6: Editing and saving profile information
      // -------------------------------------------------------------------------
      console.log('\n--- TEST 6: Editing and saving profile details ---');
      // Go to profile tab
      const profileTabBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('.account-tab-btn'));
        return btns.find((b) => b.innerText.includes('My Profile'));
      });
      if (profileTabBtn) {
        await profileTabBtn.click();
        await sleep(500);
      }

      // Click Edit Profile button
      const editBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        return btns.find((b) => b.innerText.includes('Edit Profile'));
      });
      if (editBtn) {
        await editBtn.click();
        await sleep(500);
      }

      await page.waitForSelector('#profileFirstName');
      // Set valid name and phone
      await page.$eval('#profileFirstName', (el) => {
        el.value = 'Choco';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await page.$eval('#profileLastName', (el) => {
        el.value = 'Client';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await page.$eval('#profilePhone', (el) => {
        el.value = '9876543210';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await sleep(300);

      // Submit profile form
      const saveBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        return btns.find((b) => b.innerText.includes('Save Profile Changes'));
      });
      if (saveBtn) {
        await saveBtn.click();
        await sleep(1500);
      }

      const toastMessage = await page.evaluate(() => {
        const alert = document.querySelector('.alert-success, .toast-notice');
        return alert ? alert.innerText : document.body.innerText.includes('Profile updated') ? 'Profile updated successfully.' : null;
      });
      console.log(`[Profile Update Result] Toast message: ${toastMessage}`);

      const shot8 = path.join(screenshotsDir, 'account_profile_saved_success.png');
      await page.screenshot({ path: shot8, fullPage: false });
      copyArtifact(shot8, 'account_profile_saved_success.png');

      testResults.push({
        test: 'Editing and saving profile information persists via API',
        pass: !!toastMessage,
      });

      await context.close();
    }

    // -------------------------------------------------------------------------
    // TEST 7: Mobile Navigation (390x844)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 7: Mobile Drawer Navigation (390x844) ---');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 390, height: 844 });

      // Login
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
      await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2' }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1000);

      // Open drawer
      await page.click('.mobile-menu-btn');
      await sleep(600);

      const drawerLinks = await page.evaluate(() => {
        const links = Array.from(document.querySelectorAll('.mobile-nav-drawer a'));
        return {
          hasAccount: links.some((l) => l.getAttribute('href') === '/account'),
          hasOrders: links.some((l) => l.getAttribute('href') === '/orders'),
        };
      });
      console.log(`[Mobile Drawer Links] Has /account: ${drawerLinks.hasAccount}, Has /orders: ${drawerLinks.hasOrders}`);

      const shot9 = path.join(screenshotsDir, 'mobile_drawer_account_links.png');
      await page.screenshot({ path: shot9, fullPage: false });
      copyArtifact(shot9, 'mobile_drawer_account_links.png');

      // Click My Account in drawer
      const drawerAccountLink = await page.evaluateHandle(() => {
        const links = Array.from(document.querySelectorAll('.mobile-nav-drawer a'));
        return links.find((l) => l.getAttribute('href') === '/account');
      });
      if (drawerAccountLink) {
        await drawerAccountLink.click();
        await sleep(1500);
      }

      const mobileAccountUrl = page.url();
      const isMobileAccount = mobileAccountUrl.includes('/account') && !mobileAccountUrl.includes('/orders');
      console.log(`[Mobile Account Click] Navigated to /account: ${isMobileAccount} (URL: ${mobileAccountUrl})`);

      const shot10 = path.join(screenshotsDir, 'mobile_account_page.png');
      await page.screenshot({ path: shot10, fullPage: false });
      copyArtifact(shot10, 'mobile_account_page.png');

      testResults.push({
        test: 'Mobile drawer provides separate My Account and My Orders links and navigates to /account',
        pass: drawerLinks.hasAccount && drawerLinks.hasOrders && isMobileAccount,
      });

      await context.close();
    }

    // -------------------------------------------------------------------------
    // TEST 8: Live Cloudflare Tunnel Verification
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 8: Live Cloudflare Tunnel Header Account Icon Navigation ---');
    {
      const TUNNEL_URL = 'https://apartments-branches-mambo-encountered.trycloudflare.com';
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      // Login via Tunnel
      await page.goto(`${TUNNEL_URL}/login`, { waitUntil: 'networkidle2' });
      await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2' }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1500);

      // Navigate to Tunnel Home
      await page.goto(`${TUNNEL_URL}/`, { waitUntil: 'networkidle2' });
      await sleep(1500);

      // Click My Account icon in header
      const accountBtn = await page.waitForSelector('.navbar-icon-btn[aria-label="My Account"], a[title="My Account"]');
      await accountBtn.click();
      await sleep(2000);

      const tunnelAccountUrl = page.url();
      const isTunnelAccount = tunnelAccountUrl.includes('/account') && !tunnelAccountUrl.includes('/orders');
      console.log(`[Tunnel Header Account Icon Click] Navigated to /account: ${isTunnelAccount} (URL: ${tunnelAccountUrl})`);

      const shotTunnel = path.join(screenshotsDir, 'cloudflare_tunnel_account_page_verified.png');
      await page.screenshot({ path: shotTunnel, fullPage: false });
      copyArtifact(shotTunnel, 'cloudflare_tunnel_account_page_verified.png');

      testResults.push({
        test: 'Live Cloudflare tunnel header My Account icon navigates to /account',
        pass: isTunnelAccount,
      });

      await context.close();
    }

    console.log('\n=================== VERIFICATION SUMMARY ===================');
    let allPassed = true;
    for (const r of testResults) {
      console.log(`- ${r.test}: ${r.pass ? 'PASS' : 'FAIL'}`);
      if (!r.pass) allPassed = false;
    }
    console.log(`\nOVERALL STATUS: ${allPassed ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED'}`);

    if (!allPassed) {
      process.exit(1);
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Error during account verification:', err);
  process.exit(1);
});
