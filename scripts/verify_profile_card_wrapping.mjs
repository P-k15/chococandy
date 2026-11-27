import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:/Users/Lenovo/.gemini/antigravity/brain/133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  // 1. Login via API or form
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await page.click('button[type="submit"]');
  await page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {});

  // 2. Navigate to Account Profile
  await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.profile-details-grid', { timeout: 5000 });

  // Check card bounds & overflow
  const cardMetrics = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
    return cards.map((c, i) => {
      const val = c.querySelector('.profile-detail-value');
      const label = c.querySelector('.profile-detail-label');
      return {
        index: i,
        label: label ? label.textContent.trim() : null,
        valueText: val ? val.textContent.trim() : null,
        cardClientWidth: c.clientWidth,
        cardScrollWidth: c.scrollWidth,
        hasCardOverflow: c.scrollWidth > c.clientWidth + 1,
        valClientWidth: val ? val.clientWidth : 0,
        valScrollWidth: val ? val.scrollWidth : 0,
        hasValOverflow: val ? val.scrollWidth > val.clientWidth + 1 : false,
      };
    });
  });

  console.log('Profile Cards Metrics:', JSON.stringify(cardMetrics, null, 2));

  const screenshotPath = path.join(ARTIFACT_DIR, 'current_profile_desktop_1440x900.png');
  await page.screenshot({ path: screenshotPath, fullPage: false });
  console.log('Saved screenshot to:', screenshotPath);

  await browser.close();
}

run().catch(console.error);
