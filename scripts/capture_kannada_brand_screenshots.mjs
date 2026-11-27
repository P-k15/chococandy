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

  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const uniqueUserDataDir = path.join(os.tmpdir(), `puppeteer_brand_${Date.now()}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: uniqueUserDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  const page = await browser.newPage();

  const saveScreenshot = async (name) => {
    const localPath = path.join(screenshotsDir, name);
    const artifactPath = path.join(ARTIFACT_DIR, name);
    await page.screenshot({ path: localPath, fullPage: false });
    fs.copyFileSync(localPath, artifactPath);
    console.log(`Captured screenshot: ${name}`);
  };

  const saveElementScreenshot = async (selector, name) => {
    const el = await page.$(selector);
    if (!el) {
      console.error(`Element not found for screenshot: ${selector}`);
      return;
    }
    const localPath = path.join(screenshotsDir, name);
    const artifactPath = path.join(ARTIFACT_DIR, name);
    await el.screenshot({ path: localPath });
    fs.copyFileSync(localPath, artifactPath);
    console.log(`Captured element screenshot: ${name}`);
  };

  try {
    // 1. Visit Home on Desktop (1440x900)
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1500));

    // Capture Desktop Navbar brand
    await saveElementScreenshot('.navbar-custom', 'kannada_brand_desktop_navbar.png');

    // Scroll to footer and capture Footer brand
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await new Promise((r) => setTimeout(r, 1000));
    await saveElementScreenshot('.storefront-footer', 'kannada_brand_storefront_footer.png');

    // 2. Visit Mobile (390x844)
    await page.setViewport({ width: 390, height: 844 });
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1500));
    await saveElementScreenshot('.mobile-app-bar', 'kannada_brand_mobile_header.png');

    // 3. Admin Overview Page
    await page.setViewport({ width: 1440, height: 900 });
    await page.evaluate((authTokens) => {
      localStorage.setItem('chococandy_auth_tokens_v1', JSON.stringify({
        access: authTokens.access,
        refresh: authTokens.refresh
      }));
    }, tokenData);
    await page.goto('http://localhost:5173/admin-overview', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1500));
    await saveElementScreenshot('.vendor-sidebar-zone-header', 'kannada_brand_admin_sidebar.png');
    await saveScreenshot('kannada_brand_admin_full.png');

    console.log('All Kannada brand identity screenshots captured successfully!');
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
