import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const BASE_URL = 'http://127.0.0.1:5173';
const TUNNEL_URL = 'https://apartments-branches-mambo-encountered.trycloudflare.com';

const viewports = [
  { name: 'mobile_360x800', width: 360, height: 800 },
  { name: 'mobile_375x812', width: 375, height: 812 },
  { name: 'mobile_390x844', width: 390, height: 844 },
  { name: 'mobile_414x896', width: 414, height: 896 },
  { name: 'mobile_430x932', width: 430, height: 932 },
  { name: 'tablet_768x1024', width: 768, height: 1024 },
  { name: 'desktop_1440x900', width: 1440, height: 900 },
];

const pagesToTest = [
  { name: 'home', path: '/' },
  { name: 'products', path: '/products' },
  { name: 'events', path: '/events' },
  { name: 'cart', path: '/cart' },
  { name: 'account', path: '/account?tab=profile' },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();
  const summary = [];

  for (const vp of viewports) {
    await page.setViewport({
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 2,
      isMobile: vp.width <= 768,
      hasTouch: vp.width <= 768,
    });

    console.log(`\n================ Testing Viewport: ${vp.name} (${vp.width}x${vp.height}) ================`);

    for (const p of pagesToTest) {
      const url = `${BASE_URL}${p.path}`;
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
      await sleep(600);

      const pageMetrics = await page.evaluate((isMobile) => {
        const docEl = document.documentElement;
        const horizOverflow = docEl.scrollWidth > window.innerWidth;

        let brandStatus = null;
        if (isMobile) {
          const latin = document.querySelector('.mobile-brand-latin');
          const kannada = document.querySelector('.mobile-brand-kannada');
          const location = document.querySelector('.mobile-location-tag');
          brandStatus = {
            latinVisible: !!latin && latin.offsetParent !== null,
            latinColor: latin ? window.getComputedStyle(latin).color : null,
            kannadaVisible: !!kannada && kannada.offsetParent !== null,
            kannadaColor: kannada ? window.getComputedStyle(kannada).color : null,
            locationVisible: !!location && location.offsetParent !== null,
          };
        } else {
          const latin = document.querySelector('.brand-text-latin');
          const kannada = document.querySelector('.brand-text-kannada');
          brandStatus = {
            latinVisible: !!latin && latin.offsetParent !== null,
            kannadaVisible: !!kannada && kannada.offsetParent !== null,
          };
        }

        const bottomNav = document.querySelector('.mobile-bottom-nav');
        const bottomNavVisible = bottomNav ? window.getComputedStyle(bottomNav).display !== 'none' : false;
        const activeNavSpan = bottomNav ? bottomNav.querySelector('.mobile-nav-item.active span')?.textContent : null;

        // Hero image check
        const heroImg = document.querySelector('.festive-hero-visual-img');
        const heroLoaded = heroImg ? (heroImg.complete && heroImg.naturalWidth > 0) : null;
        const heroDim = heroImg ? { w: heroImg.clientWidth, h: heroImg.clientHeight, natW: heroImg.naturalWidth, natH: heroImg.naturalHeight } : null;

        return {
          scrollWidth: docEl.scrollWidth,
          innerWidth: window.innerWidth,
          horizOverflow,
          brandStatus,
          bottomNavVisible,
          activeNavSpan,
          heroLoaded,
          heroDim,
        };
      }, vp.width <= 768);

      console.log(`[${p.name}] at ${vp.width}x${vp.height}:`);
      console.log(`  HorizOverflow: ${pageMetrics.horizOverflow} (scrollWidth=${pageMetrics.scrollWidth}, innerWidth=${pageMetrics.innerWidth})`);
      console.log(`  Brand:`, pageMetrics.brandStatus);
      console.log(`  BottomNavVisible: ${pageMetrics.bottomNavVisible} (Active: ${pageMetrics.activeNavSpan})`);
      if (pageMetrics.heroLoaded !== null) {
        console.log(`  HeroImage: loaded=${pageMetrics.heroLoaded}, renderDim=${pageMetrics.heroDim?.w}x${pageMetrics.heroDim?.h}, natDim=${pageMetrics.heroDim?.natW}x${pageMetrics.heroDim?.natH}`);
      }

      // Save screenshot for home on all viewports, and for other pages on 390x844
      if (p.name === 'home' || vp.name === 'mobile_390x844') {
        const destFile = `responsive_${vp.name}_${p.name}.png`;
        const destPath = path.join(ARTIFACT_DIR, destFile);
        await page.screenshot({ path: destPath });
        console.log(`  Saved screenshot: ${destFile}`);
      }

      summary.push({
        viewport: vp.name,
        page: p.name,
        horizOverflow: pageMetrics.horizOverflow,
        brandStatus: pageMetrics.brandStatus,
        bottomNavVisible: pageMetrics.bottomNavVisible,
      });
    }
  }

  // Full page screenshot of mobile homepage (390x844)
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0', timeout: 30000 });
  await sleep(800);
  const fullMobileFile = 'mobile_homepage_full_390x844.png';
  await page.screenshot({ path: path.join(ARTIFACT_DIR, fullMobileFile), fullPage: true });
  console.log(`Saved full mobile homepage screenshot: ${fullMobileFile}`);

  // Test live Cloudflare Tunnel on 390x844
  console.log(`\n================ Testing Live Cloudflare Tunnel on Mobile (390x844) ================`);
  try {
    await page.goto(TUNNEL_URL, { waitUntil: 'networkidle0', timeout: 30000 });
    await sleep(1500);
    const tunnelFile = 'cloudflare_tunnel_mobile_390x844.png';
    await page.screenshot({ path: path.join(ARTIFACT_DIR, tunnelFile) });
    console.log(`Saved Cloudflare Tunnel screenshot: ${tunnelFile}`);
  } catch (err) {
    console.warn(`Tunnel verification warning: ${err.message}`);
  }

  await browser.close();
  console.log('\n================ ALL RESPONSIVE TESTS COMPLETED SUCCESSFULLY ================');
}

run().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
