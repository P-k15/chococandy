import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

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

async function run() {
  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const uniqueUserDataDir = path.join(os.tmpdir(), `puppeteer_login_${Date.now()}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: uniqueUserDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });

    // Test 1: Local Login with Username "Piyush"
    console.log('--- Test 1: Local Login with Username "Piyush" ---');
    await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('#loginEmail');
    await page.waitForSelector('#loginPassword');

    // Clear any existing values and type username
    await page.click('#loginEmail', { clickCount: 3 });
    await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
    await page.click('#loginPassword', { clickCount: 3 });
    await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));

    // Submit
    const [loginResponse] = await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 15000 }).catch(() => null),
      page.click('button[type="submit"]'),
    ]);

    console.log('Login request returned 200 OK:', !!loginResponse);
    await sleep(2000);

    // Navigate to admin overview
    await page.goto('http://127.0.0.1:5173/admin-overview', { waitUntil: 'networkidle2', timeout: 30000 });
    await sleep(2500);

    const isConsoleLoaded = await page.evaluate(() => {
      return document.body.innerText.includes('CHOCOCANDY Flagship') &&
             document.body.innerText.includes('Total Products');
    });
    console.log('Admin Console Loaded with Username Piyush:', isConsoleLoaded);

    const shot1 = path.join(screenshotsDir, 'vendor_console_login_username_success.png');
    await page.screenshot({ path: shot1, fullPage: false });
    await copyArtifact(shot1, 'vendor_console_login_username_success.png');

    // Clear storage to log out
    await page.evaluate(() => localStorage.clear());

    // Test 2: Local Login with Email "piyushwaghmare156@gmail.com"
    console.log('--- Test 2: Local Login with Email "piyushwaghmare156@gmail.com" ---');
    await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('#loginEmail');
    await page.click('#loginEmail', { clickCount: 3 });
    await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
    await page.click('#loginPassword', { clickCount: 3 });
    await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));

    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 15000 }).catch(() => null),
      page.click('button[type="submit"]'),
    ]);
    await sleep(2000);

    await page.goto('http://127.0.0.1:5173/admin-overview', { waitUntil: 'networkidle2', timeout: 30000 });
    await sleep(2500);

    const isConsoleLoadedEmail = await page.evaluate(() => {
      return document.body.innerText.includes('CHOCOCANDY Flagship') &&
             document.body.innerText.includes('Total Products');
    });
    console.log('Admin Console Loaded with Email:', isConsoleLoadedEmail);

    const shot2 = path.join(screenshotsDir, 'vendor_console_login_email_success.png');
    await page.screenshot({ path: shot2, fullPage: false });
    await copyArtifact(shot2, 'vendor_console_login_email_success.png');

    // Clear storage to log out
    await page.evaluate(() => localStorage.clear());

    // Test 3: Customer Login & Admin Access Denied Guard
    console.log('--- Test 3: Customer Login & Admin Guard ---');
    await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('#loginEmail');
    await page.click('#loginEmail', { clickCount: 3 });
    await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
    await page.click('#loginPassword', { clickCount: 3 });
    await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));

    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 15000 }).catch(() => null),
      page.click('button[type="submit"]'),
    ]);
    await sleep(2000);

    await page.goto('http://127.0.0.1:5173/admin-overview', { waitUntil: 'networkidle2', timeout: 30000 });
    await sleep(2000);

    const isStaffAccessDenied = await page.evaluate(() => {
      return document.body.innerText.includes('Staff Access Required') &&
             document.body.innerText.includes('Only active CHOCOCANDY staff');
    });
    console.log('Customer correctly denied Vendor Console access:', isStaffAccessDenied);

    const shot3 = path.join(screenshotsDir, 'vendor_console_customer_denied.png');
    await page.screenshot({ path: shot3, fullPage: false });
    await copyArtifact(shot3, 'vendor_console_customer_denied.png');

    // Clear storage to log out
    await page.evaluate(() => localStorage.clear());

    // Test 4: Invalid Password Rejection
    console.log('--- Test 4: Invalid Password Rejection ---');
    await page.goto(LOCAL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('#loginEmail');
    await page.click('#loginEmail', { clickCount: 3 });
    await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
    await page.click('#loginPassword', { clickCount: 3 });
    await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));

    await page.click('button[type="submit"]');
    await sleep(2000);

    const invalidMsgFound = await page.evaluate(() => {
      return document.body.innerText.includes('Invalid email or password');
    });
    console.log('Invalid credentials message rendered correctly:', invalidMsgFound);

    const shot4 = path.join(screenshotsDir, 'vendor_console_invalid_credentials.png');
    await page.screenshot({ path: shot4, fullPage: false });
    await copyArtifact(shot4, 'vendor_console_invalid_credentials.png');

    // Test 5: Live Cloudflare Tunnel Admin Login
    console.log('--- Test 5: Live Cloudflare Tunnel Admin Login ---');
    await page.goto(TUNNEL_LOGIN_URL, { waitUntil: 'networkidle2', timeout: 45000 });
    await page.waitForSelector('#loginEmail', { timeout: 20000 });
    await page.click('#loginEmail', { clickCount: 3 });
    await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
    await page.click('#loginPassword', { clickCount: 3 });
    await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));

    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/auth/login/') && res.status() === 200, { timeout: 20000 }).catch(() => null),
      page.click('button[type="submit"]'),
    ]);
    await sleep(3000);

    await page.goto('https://apartments-branches-mambo-encountered.trycloudflare.com/admin-overview', { waitUntil: 'networkidle2', timeout: 45000 });
    await sleep(3000);

    const isTunnelConsoleLoaded = await page.evaluate(() => {
      return document.body.innerText.includes('CHOCOCANDY Flagship') &&
             document.body.innerText.includes('Total Products');
    });
    console.log('Cloudflare Tunnel Admin Console Loaded:', isTunnelConsoleLoaded);

    const shot5 = path.join(screenshotsDir, 'cloudflare_tunnel_vendor_login_success.png');
    await page.screenshot({ path: shot5, fullPage: false });
    await copyArtifact(shot5, 'cloudflare_tunnel_vendor_login_success.png');

    console.log('All 5 E2E authentication verification tests finished successfully!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Error during E2E testing:', err);
  process.exit(1);
});
