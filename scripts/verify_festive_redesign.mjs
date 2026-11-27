import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';

const VIEWPORTS = [
  { name: 'Desktop (1440x900)', width: 1440, height: 900, filename: 'festive_home_desktop_1440.png' },
  { name: 'Tablet (768x1024)', width: 768, height: 1024, filename: 'festive_home_tablet_768.png' },
  { name: 'Mobile (390x844)', width: 390, height: 844, filename: 'festive_home_mobile_390.png' },
  { name: 'Small Mobile (320x640)', width: 320, height: 640, filename: 'festive_home_mobile_320.png' },
];

async function main() {
  const screenshotsDir = path.join(process.cwd(), 'scripts', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const uniqueUserDataDir = path.join(os.tmpdir(), `puppeteer_festive_${Date.now()}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: uniqueUserDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();

  const overflowResults = [];

  try {
    for (const vp of VIEWPORTS) {
      console.log(`Testing viewport: ${vp.name}...`);
      await page.setViewport({ width: vp.width, height: vp.height });
      await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
      await new Promise((r) => setTimeout(r, 1500));

      // Check horizontal overflow
      const overflow = await page.evaluate(() => {
        const docEl = document.documentElement;
        const scrollWidth = docEl.scrollWidth;
        const clientWidth = docEl.clientWidth;
        const bodyScrollWidth = document.body.scrollWidth;
        const windowInnerWidth = window.innerWidth;
        const hasOverflow = scrollWidth > clientWidth || bodyScrollWidth > windowInnerWidth;
        return { scrollWidth, clientWidth, bodyScrollWidth, windowInnerWidth, hasOverflow };
      });

      console.log(`[${vp.name}] Overflow:`, overflow);
      overflowResults.push({ viewport: vp.name, ...overflow });

      // Take full page screenshot
      const localPath = path.join(screenshotsDir, vp.filename);
      const artifactPath = path.join(ARTIFACT_DIR, vp.filename);
      await page.screenshot({ path: localPath, fullPage: false });
      fs.copyFileSync(localPath, artifactPath);
      console.log(`Saved screenshot: ${vp.filename}`);
    }

    // Capture element screenshots for report
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1000));

    // 1. Header capture
    const headerEl = await page.$('.navbar-custom');
    if (headerEl) {
      const headerPath = path.join(screenshotsDir, 'festive_navbar_desktop.png');
      const headerArtifact = path.join(ARTIFACT_DIR, 'festive_navbar_desktop.png');
      await headerEl.screenshot({ path: headerPath });
      fs.copyFileSync(headerPath, headerArtifact);
      console.log('Saved festive_navbar_desktop.png');
    }

    // 2. Hero & Hall section capture
    const heroEl = (await page.$('.festive-hero-stage')) || (await page.$('.festive-hero-wrapper'));
    if (heroEl) {
      const heroPath = path.join(screenshotsDir, 'festive_hero_banner.png');
      const heroArtifact = path.join(ARTIFACT_DIR, 'festive_hero_banner.png');
      await heroEl.screenshot({ path: heroPath });
      fs.copyFileSync(heroPath, heroArtifact);
      console.log('Saved festive_hero_banner.png');
    }

    // 3. Private hall section
    const hallEl = await page.$('.private-hall-section');
    if (hallEl) {
      const hallPath = path.join(screenshotsDir, 'festive_private_hall.png');
      const hallArtifact = path.join(ARTIFACT_DIR, 'festive_private_hall.png');
      await hallEl.screenshot({ path: hallPath });
      fs.copyFileSync(hallPath, hallArtifact);
      console.log('Saved festive_private_hall.png');
    }

    // 4. Products page overflow audit & filter card verification
    console.log('\nTesting /products page for responsive overflow...');
    for (const vp of VIEWPORTS) {
      await page.setViewport({ width: vp.width, height: vp.height });
      await page.goto('http://localhost:5173/products', { waitUntil: 'networkidle2' });
      await new Promise((r) => setTimeout(r, 1200));

      const prodOverflow = await page.evaluate(() => {
        const docEl = document.documentElement;
        const scrollWidth = docEl.scrollWidth;
        const clientWidth = docEl.clientWidth;
        const bodyScrollWidth = document.body.scrollWidth;
        const windowInnerWidth = window.innerWidth;
        const hasOverflow = scrollWidth > clientWidth || bodyScrollWidth > windowInnerWidth;
        return { scrollWidth, clientWidth, bodyScrollWidth, windowInnerWidth, hasOverflow };
      });

      console.log(`[Products ${vp.name}] Overflow:`, prodOverflow);
      overflowResults.push({ viewport: `Products ${vp.name}`, ...prodOverflow });
    }

    // Capture products filter card on desktop
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto('http://localhost:5173/products', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1000));
    const filterCardEl = await page.$('.products-filter-card');
    if (filterCardEl) {
      const filterCardPath = path.join(screenshotsDir, 'products_filter_card_fixed.png');
      const filterCardArtifact = path.join(ARTIFACT_DIR, 'products_filter_card_fixed.png');
      await filterCardEl.screenshot({ path: filterCardPath });
      fs.copyFileSync(filterCardPath, filterCardArtifact);
      console.log('Saved products_filter_card_fixed.png');
    }

    // Print summary
    console.log('\n--- OVERFLOW CHECK SUMMARY ---');
    let anyOverflow = false;
    for (const r of overflowResults) {
      if (r.hasOverflow) {
        console.error(`FAILED: Horizontal overflow detected in ${r.viewport}: scrollWidth=${r.scrollWidth}, clientWidth=${r.clientWidth}`);
        anyOverflow = true;
      } else {
        console.log(`PASSED: ${r.viewport} (scrollWidth: ${r.scrollWidth} == clientWidth: ${r.clientWidth})`);
      }
    }

    if (anyOverflow) {
      throw new Error('Horizontal overflow verification failed!');
    }
    console.log('All responsive viewports PASSED with 0 horizontal overflow!');
  } finally {
    await browser.close();
    try {
      fs.rmSync(uniqueUserDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error('Error running verification script:', err);
  process.exit(1);
});
