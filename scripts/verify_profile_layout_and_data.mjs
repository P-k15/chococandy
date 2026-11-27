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

async function loginAsPiyush(page, baseUrl = BASE_URL) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForSelector('#loginEmail', { timeout: 15000 });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForFunction(() => {
    return localStorage.getItem('token') !== null || window.location.pathname !== '/login';
  }, { timeout: 15000 }).catch(() => {});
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

  const verificationResults = [];

  try {
    console.log('\n=================== 1. Multi-Viewport Responsive Profile Testing (Piyush Account) ===================');

    for (const vp of VIEWPORTS) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: vp.width, height: vp.height });

      await loginAsPiyush(page);
      await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForSelector('.profile-details-grid', { timeout: 15000 });
      await sleep(1000);

      const metrics = await page.evaluate(() => {
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;
        const hasHorizontalScroll = docScrollWidth > docClientWidth + 1;

        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const cardMetrics = cards.map((card, idx) => {
          const cardBox = card.getBoundingClientRect();
          const labelEl = card.querySelector('.profile-detail-label');
          const valueEl = card.querySelector('.profile-detail-value');
          const badgeEl = card.querySelector('.profile-badge-verified');

          const labelText = labelEl ? labelEl.innerText.trim() : '';
          const valueText = valueEl ? valueEl.innerText.trim() : '';

          const valueBox = valueEl ? valueEl.getBoundingClientRect() : null;
          const badgeBox = badgeEl ? badgeEl.getBoundingClientRect() : null;

          // Check if value extends beyond card right boundary (allow 1px rounding)
          const valueOverflows = valueBox ? valueBox.right > cardBox.right + 1.5 : false;
          const badgeOverflows = badgeBox ? badgeBox.right > cardBox.right + 1.5 : false;

          return {
            index: idx,
            label: labelText,
            value: valueText,
            cardBox: { width: cardBox.width, height: cardBox.height, left: cardBox.left, right: cardBox.right },
            valueOverflows,
            badgeOverflows,
            isOverflowing: valueOverflows || badgeOverflows,
          };
        });

        // Check hero banner title
        const heroTitle = document.querySelector('.account-hero-title')?.textContent?.trim();

        const anyCardOverflowing = cardMetrics.some((c) => c.isOverflowing);

        // Find Full Name and Email Address cards
        const fullNameCard = cardMetrics.find((c) => c.label.includes('FULL NAME'));
        const emailCard = cardMetrics.find((c) => c.label.includes('EMAIL ADDRESS'));

        const fullNameCorrect = fullNameCard ? fullNameCard.value === 'Not provided' : false;
        const emailCorrect = emailCard ? emailCard.value === (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com') : false;

        return {
          hasHorizontalScroll,
          docScrollWidth,
          docClientWidth,
          heroTitle,
          cardCount: cards.length,
          anyCardOverflowing,
          fullNameCorrect,
          fullNameValue: fullNameCard?.value,
          emailCorrect,
          emailValue: emailCard?.value,
          cardMetrics,
        };
      });

      console.log(`[Viewport ${vp.name}] Cards: ${metrics.cardCount}, HorizScroll: ${metrics.hasHorizontalScroll}, AnyOverflow: ${metrics.anyCardOverflowing}`);
      console.log(`  -> Full Name Displayed: "${metrics.fullNameValue}" (Correct Not provided: ${metrics.fullNameCorrect})`);
      console.log(`  -> Email Displayed: "${metrics.emailValue}" (Overflow: ${metrics.cardMetrics.find(c => c.label.includes('EMAIL'))?.valueOverflows})`);

      const shotPath = path.join(screenshotsDir, `profile_responsive_${vp.name}.png`);
      await page.screenshot({ path: shotPath, fullPage: false });
      copyArtifact(shotPath, `profile_responsive_${vp.name}.png`);

      verificationResults.push({
        viewport: vp.name,
        horizScroll: metrics.hasHorizontalScroll,
        anyOverflow: metrics.anyCardOverflowing,
        fullNameCorrect: metrics.fullNameCorrect,
        pass: !metrics.hasHorizontalScroll && !metrics.anyCardOverflowing && metrics.fullNameCorrect,
      });

      await context.close();
    }

    // -------------------------------------------------------------------------
    // 2. Verified Customer Account (Test Customer with genuine Name)
    // -------------------------------------------------------------------------
    console.log('\n=================== 2. Test Customer with Genuine Name ===================');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
      await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
      await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2' }),
        page.click('button[type="submit"]'),
      ]);
      await sleep(1000);

      await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'networkidle2' });
      await sleep(1500);

      const customerCheck = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const fullNameEl = cards[0]?.querySelector('.profile-detail-value');
        const emailEl = cards[1]?.querySelector('.profile-detail-value');
        return {
          fullName: fullNameEl?.textContent?.trim(),
          email: emailEl?.textContent?.trim(),
        };
      });

      console.log(`[Customer Account] Full Name: "${customerCheck.fullName}", Email: "${customerCheck.email}"`);
      const shotCust = path.join(screenshotsDir, 'profile_customer_genuine_name.png');
      await page.screenshot({ path: shotCust, fullPage: false });
      copyArtifact(shotCust, 'profile_customer_genuine_name.png');

      await context.close();
    }

    // -------------------------------------------------------------------------
    // 3. Live Cloudflare Tunnel Verification
    // -------------------------------------------------------------------------
    console.log('\n=================== 3. Live Cloudflare Tunnel Profile Verification ===================');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      console.log(`Logging in via Cloudflare Tunnel: ${TUNNEL_URL}/login`);
      await loginAsPiyush(page, TUNNEL_URL);
      await page.goto(`${TUNNEL_URL}/account?tab=profile`, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForSelector('.profile-details-grid', { timeout: 20000 });
      await sleep(2000);

      const tunnelCheck = await page.evaluate(() => {
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;
        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const anyOverflow = cards.some((card) => {
          const cardBox = card.getBoundingClientRect();
          const valBox = card.querySelector('.profile-detail-value')?.getBoundingClientRect();
          return valBox ? valBox.right > cardBox.right + 1.5 : false;
        });
        const fullName = cards[0]?.querySelector('.profile-detail-value')?.textContent?.trim();
        return {
          horizScroll: docScrollWidth > docClientWidth + 1,
          anyOverflow,
          fullName,
        };
      });

      console.log(`[Tunnel Profile Check] HorizScroll: ${tunnelCheck.horizScroll}, Overflow: ${tunnelCheck.anyOverflow}, Full Name: "${tunnelCheck.fullName}"`);
      const shotTunnel = path.join(screenshotsDir, 'cloudflare_tunnel_profile_card_verified.png');
      await page.screenshot({ path: shotTunnel, fullPage: false });
      copyArtifact(shotTunnel, 'cloudflare_tunnel_profile_card_verified.png');

      await context.close();
    }

    console.log('\n=================== VERIFICATION SUMMARY ===================');
    let allPassed = true;
    for (const r of verificationResults) {
      console.log(`- Viewport ${r.viewport}: ${r.pass ? 'PASS' : 'FAIL'} (NoOverflow: ${!r.anyOverflow}, NoHorizScroll: ${!r.horizScroll}, NameCorrect: ${r.fullNameCorrect})`);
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
  console.error('Error during profile verification:', err);
  process.exit(1);
});
