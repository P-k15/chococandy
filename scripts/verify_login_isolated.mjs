import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const LOCAL_LOGIN_URL = 'http://127.0.0.1:5173/login';
const TUNNEL_LOGIN_URL = 'https://apartments-branches-mambo-encountered.trycloudflare.com/login';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function copyArtifact(srcPath, destFilename) {
  if (fs.existsSync(srcPath)) {
    const destPath = path.join(ARTIFACT_DIR, destFilename);
    fs.copyFileSync(srcPath, destPath);
    console.log(`Saved artifact: ${destPath}`);
  }
}

async function testWithIsolatedContext(browser, testName, fn) {
  console.log(`\n=================== ${testName} ===================`);
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  try {
    await fn(page);
  } finally {
    await context.close();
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
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  try {
    // 1. Admin Login with Username "Piyush"
    await testWithIsolatedContext(browser, 'Test 1: Admin Login with Username "Piyush"', async (page) => {
      await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
      await page.waitForSelector('#loginEmail');
      await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));

      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 15000 }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1500);

      await page.goto('http://127.0.0.1:5173/admin-overview', { waitUntil: 'networkidle2', timeout: 30000 });
      await sleep(2500);

      const title = await page.evaluate(() => document.body.innerText);
      const isLoaded = title.includes('CHOCOCANDY Flagship') && title.includes('Total Products');
      console.log('Result Test 1 (Username Piyush):', isLoaded ? 'PASS' : 'FAIL');

      const shot = path.join(screenshotsDir, 'vendor_console_login_username_success.png');
      await page.screenshot({ path: shot, fullPage: false });
      await copyArtifact(shot, 'vendor_console_login_username_success.png');
    });

    // 2. Admin Login with Email "piyushwaghmare156@gmail.com"
    await testWithIsolatedContext(browser, 'Test 2: Admin Login with Email "piyushwaghmare156@gmail.com"', async (page) => {
      await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
      await page.waitForSelector('#loginEmail');
      await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));

      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 15000 }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1500);

      await page.goto('http://127.0.0.1:5173/admin-overview', { waitUntil: 'networkidle2', timeout: 30000 });
      await sleep(2500);

      const title = await page.evaluate(() => document.body.innerText);
      const isLoaded = title.includes('CHOCOCANDY Flagship') && title.includes('Total Products');
      console.log('Result Test 2 (Email Admin):', isLoaded ? 'PASS' : 'FAIL');

      const shot = path.join(screenshotsDir, 'vendor_console_login_email_success.png');
      await page.screenshot({ path: shot, fullPage: false });
      await copyArtifact(shot, 'vendor_console_login_email_success.png');
    });

    // 3. Customer Login & Vendor Console Access Blocked Guard
    await testWithIsolatedContext(browser, 'Test 3: Customer Login & Admin Guard', async (page) => {
      await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
      await page.waitForSelector('#loginEmail');
      await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));

      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 15000 }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1500);

      // Attempt to access Vendor Console
      await page.goto('http://127.0.0.1:5173/admin-overview', { waitUntil: 'networkidle2', timeout: 30000 });
      await sleep(2000);

      const text = await page.evaluate(() => document.body.innerText);
      const isBlocked = text.includes('Staff Access Required') && text.includes('Only active CHOCOCANDY staff');
      console.log('Result Test 3 (Customer Access Denied Guard):', isBlocked ? 'PASS' : 'FAIL');

      const shot = path.join(screenshotsDir, 'vendor_console_customer_denied.png');
      await page.screenshot({ path: shot, fullPage: false });
      await copyArtifact(shot, 'vendor_console_customer_denied.png');
    });

    // 4. Invalid Password Rejection
    await testWithIsolatedContext(browser, 'Test 4: Invalid Password Rejection', async (page) => {
      await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
      await page.waitForSelector('#loginEmail');
      await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));

      await page.click('button[type="submit"]');
      await sleep(2000);

      const text = await page.evaluate(() => document.body.innerText);
      const hasError = text.includes('Invalid email or password');
      console.log('Result Test 4 (Invalid Credentials Rejection):', hasError ? 'PASS' : 'FAIL', 'Found text snippet:', text.slice(0, 300));

      const shot = path.join(screenshotsDir, 'vendor_console_invalid_credentials.png');
      await page.screenshot({ path: shot, fullPage: false });
      await copyArtifact(shot, 'vendor_console_invalid_credentials.png');
    });

    // 5. Live Cloudflare Tunnel Admin Login
    await testWithIsolatedContext(browser, 'Test 5: Live Cloudflare Tunnel Admin Login', async (page) => {
      await page.goto(TUNNEL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 45000 });
      await page.waitForSelector('#loginEmail', { timeout: 20000 });
      await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));

      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 20000 }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(3000);

      await page.goto('https://apartments-branches-mambo-encountered.trycloudflare.com/admin-overview', { waitUntil: 'networkidle2', timeout: 45000 });
      await sleep(3500);

      const text = await page.evaluate(() => document.body.innerText);
      const isLoaded = text.includes('CHOCOCANDY Flagship') && text.includes('Total Products');
      console.log('Result Test 5 (Cloudflare Tunnel Admin Console):', isLoaded ? 'PASS' : 'FAIL');

      const shot = path.join(screenshotsDir, 'cloudflare_tunnel_vendor_login_success.png');
      await page.screenshot({ path: shot, fullPage: false });
      await copyArtifact(shot, 'cloudflare_tunnel_vendor_login_success.png');
    });

    console.log('\nAll isolated E2E tests finished.');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Error during isolated E2E testing:', err);
  process.exit(1);
});
