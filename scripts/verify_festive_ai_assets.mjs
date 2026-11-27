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

  const results = {};

  try {
    console.log('\n=================== 1. Desktop Visual Verification (1440x900) ===================');
    {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForSelector('.festive-hero-stage', { timeout: 15000 });
      await sleep(1500);

      const pageCheck = await page.evaluate(() => {
        const heroImg = document.querySelector('.festive-hero-visual-img');
        const occasionImgs = Array.from(document.querySelectorAll('.private-hall-card-img'));

        return {
          heroLoaded: heroImg ? heroImg.complete && heroImg.naturalWidth > 0 : false,
          heroSrc: heroImg ? heroImg.currentSrc : null,
          heroWidth: heroImg ? heroImg.naturalWidth : 0,
          heroHeight: heroImg ? heroImg.naturalHeight : 0,
          occasionCount: occasionImgs.length,
          allOccasionsLoaded: occasionImgs.every((img) => img.complete && img.naturalWidth > 0),
          occasionDetails: occasionImgs.map((img) => ({
            src: img.currentSrc,
            loaded: img.complete && img.naturalWidth > 0,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          })),
        };
      });

      console.log('Hero Banner Image: Loaded=' + pageCheck.heroLoaded + ', Dimensions=' + pageCheck.heroWidth + 'x' + pageCheck.heroHeight);
      console.log('Occasion Cards (' + pageCheck.occasionCount + '): All Loaded=' + pageCheck.allOccasionsLoaded);
      pageCheck.occasionDetails.forEach((o, idx) => {
        console.log(`  Card ${idx + 1}: ${o.src} (${o.naturalWidth}x${o.naturalHeight}) - Loaded: ${o.loaded}`);
      });

      const shotDesktop = path.join(screenshotsDir, 'homepage_festive_ai_desktop_1440x900.png');
      await page.screenshot({ path: shotDesktop, fullPage: false });
      copyArtifact(shotDesktop, 'homepage_festive_ai_desktop_1440x900.png');

      // Scroll to Private Hall Occasions Section
      await page.evaluate(() => {
        document.querySelector('.private-hall-section')?.scrollIntoView({ behavior: 'instant', block: 'center' });
      });
      await sleep(1000);
      const shotOccasions = path.join(screenshotsDir, 'homepage_festive_occasions_desktop.png');
      await page.screenshot({ path: shotOccasions, fullPage: false });
      copyArtifact(shotOccasions, 'homepage_festive_occasions_desktop.png');

      results.desktop = pageCheck;
      await page.close();
    }

    console.log('\n=================== 2. Mobile Visual Verification (390x844) ===================');
    {
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 844 });
      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForSelector('.festive-hero-stage', { timeout: 15000 });
      await sleep(1500);

      const mobileCheck = await page.evaluate(() => {
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;
        const heroImg = document.querySelector('.festive-hero-visual-img');
        const occasionImgs = Array.from(document.querySelectorAll('.private-hall-card-img'));

        return {
          horizScroll: docScrollWidth > docClientWidth + 1,
          heroLoaded: heroImg ? heroImg.complete && heroImg.naturalWidth > 0 : false,
          allOccasionsLoaded: occasionImgs.every((img) => img.complete && img.naturalWidth > 0),
        };
      });

      console.log('Mobile Check: HorizScroll=' + mobileCheck.horizScroll + ', HeroLoaded=' + mobileCheck.heroLoaded + ', OccasionsLoaded=' + mobileCheck.allOccasionsLoaded);

      const shotMobile = path.join(screenshotsDir, 'homepage_festive_ai_mobile_390x844.png');
      await page.screenshot({ path: shotMobile, fullPage: false });
      copyArtifact(shotMobile, 'homepage_festive_ai_mobile_390x844.png');

      results.mobile = mobileCheck;
      await page.close();
    }

    console.log('\n=================== 3. Live Cloudflare Tunnel Verification ===================');
    {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 900 });
      console.log(`Navigating to ${TUNNEL_URL}`);
      await page.goto(TUNNEL_URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForSelector('.festive-hero-stage', { timeout: 20000 });
      await page.waitForFunction(() => {
        const heroImg = document.querySelector('.festive-hero-visual-img');
        const occasionImgs = Array.from(document.querySelectorAll('.private-hall-card-img'));
        return heroImg && heroImg.complete && heroImg.naturalWidth > 0 &&
               occasionImgs.length === 4 && occasionImgs.every(img => img.complete && img.naturalWidth > 0);
      }, { timeout: 25000 }).catch(() => {});
      await sleep(1500);

      const tunnelCheck = await page.evaluate(() => {
        const heroImg = document.querySelector('.festive-hero-visual-img');
        const occasionImgs = Array.from(document.querySelectorAll('.private-hall-card-img'));
        return {
          heroLoaded: heroImg ? heroImg.complete && heroImg.naturalWidth > 0 : false,
          allOccasionsLoaded: occasionImgs.every((img) => img.complete && img.naturalWidth > 0),
        };
      });

      console.log('Cloudflare Tunnel Check: HeroLoaded=' + tunnelCheck.heroLoaded + ', OccasionsLoaded=' + tunnelCheck.allOccasionsLoaded);

      const shotTunnel = path.join(screenshotsDir, 'cloudflare_tunnel_festive_ai_homepage.png');
      await page.screenshot({ path: shotTunnel, fullPage: false });
      copyArtifact(shotTunnel, 'cloudflare_tunnel_festive_ai_homepage.png');

      results.tunnel = tunnelCheck;
      await page.close();
    }

    console.log('\n=================== VERIFICATION SUMMARY ===================');
    const p1 = results.desktop.heroLoaded && results.desktop.allOccasionsLoaded;
    const p2 = !results.mobile.horizScroll && results.mobile.heroLoaded && results.mobile.allOccasionsLoaded;
    const p3 = results.tunnel.heroLoaded && results.tunnel.allOccasionsLoaded;

    console.log(`1. Desktop Hero & 4 Occasion Cards Loaded: ${p1 ? 'PASS' : 'FAIL'}`);
    console.log(`2. Mobile Viewport Layout & Image Rendering: ${p2 ? 'PASS' : 'FAIL'}`);
    console.log(`3. Live Cloudflare Tunnel Delivery: ${p3 ? 'PASS' : 'FAIL'}`);

    if (p1 && p2 && p3) {
      console.log('\n>>> ALL FESTIVE ASSET CHECKS PASSED! <<<');
    } else {
      console.error('\n>>> SOME CHECKS FAILED! <<<');
      process.exit(1);
    }

  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Error during festive assets verification:', err);
  process.exit(1);
});
