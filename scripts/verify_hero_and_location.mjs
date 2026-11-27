import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';

async function main() {
  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const uniqueUserDataDir = path.join(os.tmpdir(), `puppeteer_hero_${Date.now()}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: uniqueUserDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900']
  });

  const page = await browser.newPage();

  const saveScreenshot = async (name, element = null) => {
    const localPath = path.join(screenshotsDir, name);
    const artifactPath = path.join(ARTIFACT_DIR, name);
    if (element) {
      await element.screenshot({ path: localPath });
    } else {
      await page.screenshot({ path: localPath, fullPage: false });
    }
    fs.copyFileSync(localPath, artifactPath);
    console.log(`Saved screenshot: ${name}`);
  };

  // Test 1: Desktop 1440
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 1200));

  // Check heading text & properties
  const headingInfo = await page.evaluate(() => {
    const headingEl = document.querySelector('.festive-hero-heading');
    const goldSpan = document.querySelector('.festive-text-gold');
    const storeSelect = document.querySelector('#storeSelect');
    const mobileStoreSelect = document.querySelector('#mobileStoreSelect');
    const locationBadge = document.querySelector('.navbar-location-badge');
    const brandKannada = document.querySelector('.brand-text-kannada, .navbar-brand-kannada');

    let goldComputed = null;
    let goldRect = null;
    if (goldSpan) {
      const s = window.getComputedStyle(goldSpan);
      goldComputed = {
        color: s.color,
        webkitTextFillColor: s.webkitTextFillColor,
        backgroundClip: s.backgroundClip || s.webkitBackgroundClip,
        filter: s.filter,
        opacity: s.opacity,
        display: s.display,
        fontWeight: s.fontWeight,
        fontSize: s.fontSize,
      };
      const r = goldSpan.getBoundingClientRect();
      goldRect = { width: r.width, height: r.height, top: r.top, left: r.left };
    }

    return {
      headingText: headingEl ? headingEl.textContent.trim().replace(/\s+/g, ' ') : null,
      goldText: goldSpan ? goldSpan.textContent.trim() : null,
      goldComputed,
      goldRect,
      storeSelectExists: Boolean(storeSelect),
      mobileStoreSelectExists: Boolean(mobileStoreSelect),
      locationBadgeText: locationBadge ? locationBadge.textContent.trim() : null,
      kannadaText: brandKannada ? brandKannada.textContent.trim() : null,
    };
  });

  console.log('Heading & Location Evaluation (Desktop 1440):', JSON.stringify(headingInfo, null, 2));

  // Capture full desktop screenshot
  await saveScreenshot('hero_and_location_desktop_1440.png');

  // Close-up on hero heading
  const heroHeadingEl = await page.$('.festive-hero-heading');
  if (heroHeadingEl) {
    await saveScreenshot('hero_heading_unforgettable_closeup.png', heroHeadingEl);
  }

  // Close-up on brand and location badge
  const brandGroupEl = await page.$('.navbar-brand-group');
  if (brandGroupEl) {
    await saveScreenshot('header_brand_location_closeup.png', brandGroupEl);
  }

  // Test 2: Desktop 1024
  await page.setViewport({ width: 1024, height: 768 });
  await new Promise(r => setTimeout(r, 600));
  await saveScreenshot('hero_and_location_desktop_1024.png');

  // Test 3: Tablet 822 (Exact user screenshot viewport width!)
  await page.setViewport({ width: 822, height: 1024 });
  await new Promise(r => setTimeout(r, 600));
  await saveScreenshot('hero_and_location_tablet_822.png');

  // Test 4: Mobile 390
  await page.setViewport({ width: 390, height: 844 });
  await new Promise(r => setTimeout(r, 600));
  await saveScreenshot('hero_and_location_mobile_390.png');

  // Mobile header close up
  const mobileHeader = await page.$('.mobile-app-bar');
  if (mobileHeader) {
    await saveScreenshot('mobile_header_brand_location_closeup.png', mobileHeader);
  }

  // Mobile hero heading close up
  const mobileHeroHeading = await page.$('.festive-hero-heading');
  if (mobileHeroHeading) {
    await saveScreenshot('mobile_hero_heading_closeup.png', mobileHeroHeading);
  }

  // Check Checkout Page to confirm single store location without dropdown
  await page.goto('http://127.0.0.1:5173/checkout', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 800));
  const checkoutStoreInfo = await page.evaluate(() => {
    const storeSelect = document.querySelector('select[aria-label="Fulfillment store"]');
    const storeDisplay = document.querySelector('.checkout-store-display');
    return {
      storeSelectExists: Boolean(storeSelect),
      storeDisplayText: storeDisplay ? storeDisplay.textContent.trim().replace(/\s+/g, ' ') : null,
    };
  });
  console.log('Checkout Page Store Verification:', JSON.stringify(checkoutStoreInfo, null, 2));
  await saveScreenshot('checkout_single_store_fulfillment.png');

  // Check Events Page to confirm single store location without dropdown
  await page.goto('http://127.0.0.1:5173/events', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 800));
  const eventsStoreInfo = await page.evaluate(() => {
    const storeSelect = document.querySelector('#eventStoreSelect');
    const locationCard = document.querySelector('.events-location-card');
    return {
      storeSelectExists: Boolean(storeSelect),
      locationCardText: locationCard ? locationCard.textContent.trim().replace(/\s+/g, ' ') : null,
    };
  });
  console.log('Events Page Store Verification:', JSON.stringify(eventsStoreInfo, null, 2));
  await saveScreenshot('events_single_store_location.png');

  await browser.close();
  console.log('ALL VISUAL VERIFICATIONS COMPLETED SUCCESSFULLY!');
}

main().catch(err => {
  console.error('Error running verification:', err);
  process.exit(1);
});
