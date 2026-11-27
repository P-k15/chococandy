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

async function loginAsCustomer(page, baseUrl = BASE_URL) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForSelector('#loginEmail', { timeout: 15000 });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_CUSTOMER_EMAIL || 'customer@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_CUSTOMER_PASSWORD || ''));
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

  const testResults = {};

  try {
    // =========================================================================
    // SECTION 1: Account Without a Name Initially (Piyush Account)
    // =========================================================================
    console.log('\n=================== 1. Account Without a Name (Not Provided State) ===================');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      await loginAsPiyush(page);
      await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.profile-details-grid', { timeout: 15000 });
      await sleep(1000);

      const unnamedState = await page.evaluate(() => {
        const heroTitle = document.querySelector('.account-hero-title')?.textContent?.trim();
        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const nameCardValue = cards[0]?.querySelector('.profile-detail-value')?.textContent?.trim();
        const isItalicNotProvided = !!cards[0]?.querySelector('.profile-detail-value em');
        const emailEl = cards[1]?.querySelector('.profile-detail-value');
        const emailCardValue = emailEl?.textContent?.trim();
        const hasEmailWrapper = !!emailEl?.querySelector('.profile-email-container');
        const emailUserText = emailEl?.querySelector('.profile-email-user')?.textContent?.trim();
        const emailDomainText = emailEl?.querySelector('.profile-email-domain-group')?.textContent?.trim();

        return {
          heroTitle,
          nameCardValue,
          isItalicNotProvided,
          emailCardValue,
          hasEmailWrapper,
          emailUserText,
          emailDomainText,
        };
      });

      console.log('Unnamed State (Piyush with empty DB first_name/last_name):');
      console.log('  Hero Title:', unnamedState.heroTitle);
      console.log('  Full Name Card:', unnamedState.nameCardValue, `(Italic "Not provided": ${unnamedState.isItalicNotProvided})`);
      console.log('  Email Card Text:', unnamedState.emailCardValue);
      console.log('  Email Structure: Wrapper=' + unnamedState.hasEmailWrapper + ', User=' + unnamedState.emailUserText + ', Domain=' + unnamedState.emailDomainText);

      const shotUnnamedDesktop = path.join(screenshotsDir, 'profile_unnamed_not_provided_desktop.png');
      await page.screenshot({ path: shotUnnamedDesktop, fullPage: false });
      copyArtifact(shotUnnamedDesktop, 'profile_unnamed_not_provided_desktop.png');

      testResults.unnamedState = unnamedState;

      // =========================================================================
      // SECTION 2: Edit Profile Flow (Adding Name and Saving to Backend via UI)
      // =========================================================================
      console.log('\n=================== 2. Edit Profile Flow (Adding Name via UI) ===================');
      await page.click('#editProfileBtn');
      await page.waitForSelector('#profileFirstName', { timeout: 10000 });
      await sleep(500);

      await page.type('#profileFirstName', 'Piyush');
      await page.type('#profileLastName', 'Waghmare');

      const shotEditing = path.join(screenshotsDir, 'profile_editing_form.png');
      await page.screenshot({ path: shotEditing, fullPage: false });
      copyArtifact(shotEditing, 'profile_editing_form.png');

      // Click Save Profile Changes
      await page.click('#saveProfileBtn');
      await page.waitForSelector('.profile-details-grid', { timeout: 15000 });
      await sleep(1500);

      const afterSaveState = await page.evaluate(() => {
        const heroTitle = document.querySelector('.account-hero-title')?.textContent?.trim();
        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const nameCardValue = cards[0]?.querySelector('.profile-detail-value')?.textContent?.trim();
        const avatarText = document.querySelector('.account-hero-avatar')?.textContent?.trim();
        return {
          heroTitle,
          nameCardValue,
          avatarText,
        };
      });

      console.log('After Saving Name via UI:');
      console.log('  Hero Title:', afterSaveState.heroTitle);
      console.log('  Full Name Card:', afterSaveState.nameCardValue);
      console.log('  Avatar Initials:', afterSaveState.avatarText);

      const shotSaved = path.join(screenshotsDir, 'profile_name_edited_and_saved.png');
      await page.screenshot({ path: shotSaved, fullPage: false });
      copyArtifact(shotSaved, 'profile_name_edited_and_saved.png');

      testResults.afterSaveState = afterSaveState;

      // =========================================================================
      // SECTION 3: Refreshing Page & Verifying Persistence from Backend
      // =========================================================================
      console.log('\n=================== 3. Refreshing Page & Verifying Persistence from Backend ===================');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.profile-details-grid', { timeout: 15000 });
      await sleep(1500);

      const afterReloadState = await page.evaluate(() => {
        const heroTitle = document.querySelector('.account-hero-title')?.textContent?.trim();
        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const nameCardValue = cards[0]?.querySelector('.profile-detail-value')?.textContent?.trim();
        const emailCardValue = cards[1]?.querySelector('.profile-detail-value')?.textContent?.trim();
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;

        return {
          heroTitle,
          nameCardValue,
          emailCardValue,
          horizScroll: docScrollWidth > docClientWidth + 1,
        };
      });

      console.log('After Browser Reload:');
      console.log('  Hero Title:', afterReloadState.heroTitle);
      console.log('  Full Name Card:', afterReloadState.nameCardValue);
      console.log('  Horizontal Scroll:', afterReloadState.horizScroll);

      const shotPersisted = path.join(screenshotsDir, 'profile_name_persisted_after_refresh.png');
      await page.screenshot({ path: shotPersisted, fullPage: false });
      copyArtifact(shotPersisted, 'profile_name_persisted_after_refresh.png');

      testResults.afterReloadState = afterReloadState;

      await context.close();
    }

    // =========================================================================
    // SECTION 4: Customer Account with Existing Name (Test Customer)
    // =========================================================================
    console.log('\n=================== 4. Customer Account with Existing Name ===================');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      await loginAsCustomer(page);
      await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.profile-details-grid', { timeout: 15000 });
      await sleep(1000);

      const custState = await page.evaluate(() => {
        const heroTitle = document.querySelector('.account-hero-title')?.textContent?.trim();
        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const nameCard = cards[0]?.querySelector('.profile-detail-value')?.textContent?.trim();
        const emailCard = cards[1]?.querySelector('.profile-detail-value')?.textContent?.trim();
        return { heroTitle, nameCard, emailCard };
      });

      console.log('Customer Account (Test Customer):');
      console.log('  Hero Title:', custState.heroTitle);
      console.log('  Full Name Card:', custState.nameCard);
      console.log('  Email Card:', custState.emailCard);

      const shotCust = path.join(screenshotsDir, 'profile_existing_name_customer.png');
      await page.screenshot({ path: shotCust, fullPage: false });
      copyArtifact(shotCust, 'profile_existing_name_customer.png');

      testResults.custState = custState;
      await context.close();
    }

    // =========================================================================
    // SECTION 5: Multi-Viewport Responsive Email & Card Layout Verification
    // =========================================================================
    console.log('\n=================== 5. Multi-Viewport Layout & Email Presentation ===================');
    const viewports = [
      { name: '1440x900', width: 1440, height: 900 },
      { name: '1024x768', width: 1024, height: 768 },
      { name: '822x730', width: 822, height: 730 },
      { name: '390x844', width: 390, height: 844 },
    ];

    const vpMetrics = [];
    for (const vp of viewports) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: vp.width, height: vp.height });

      await loginAsPiyush(page);
      await page.goto(`${BASE_URL}/account?tab=profile`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.profile-details-grid', { timeout: 15000 });
      await sleep(1000);

      const metrics = await page.evaluate(() => {
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;
        const hasHorizontalScroll = docScrollWidth > docClientWidth + 1;

        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const cardMetrics = cards.map((card, idx) => {
          const cardBox = card.getBoundingClientRect();
          const valEl = card.querySelector('.profile-detail-value');
          const valBox = valEl ? valEl.getBoundingClientRect() : null;
          const overflows = valBox ? valBox.right > cardBox.right + 1.0 : false;
          return {
            idx,
            label: card.querySelector('.profile-detail-label')?.textContent?.trim(),
            overflows,
            cardWidth: cardBox.width,
            valWidth: valBox?.width,
          };
        });

        const emailEl = document.querySelector('.profile-detail-email');
        const computedEmail = emailEl ? {
          fontSize: window.getComputedStyle(emailEl).fontSize,
          lineHeight: window.getComputedStyle(emailEl).lineHeight,
        } : null;

        return {
          hasHorizontalScroll,
          anyOverflow: cardMetrics.some((c) => c.overflows),
          computedEmail,
        };
      });

      console.log(`[Viewport ${vp.name}] HorizScroll=${metrics.hasHorizontalScroll}, AnyOverflow=${metrics.anyOverflow}, EmailFontSize=${metrics.computedEmail?.fontSize}`);

      const shotVp = path.join(screenshotsDir, `profile_responsive_enhanced_${vp.name}.png`);
      await page.screenshot({ path: shotVp, fullPage: false });
      copyArtifact(shotVp, `profile_responsive_enhanced_${vp.name}.png`);

      vpMetrics.push({
        viewport: vp.name,
        horizScroll: metrics.hasHorizontalScroll,
        anyOverflow: metrics.anyOverflow,
        fontSize: metrics.computedEmail?.fontSize,
        pass: !metrics.hasHorizontalScroll && !metrics.anyOverflow,
      });

      await context.close();
    }
    testResults.vpMetrics = vpMetrics;

    // =========================================================================
    // SECTION 6: Live Cloudflare Tunnel Verification
    // =========================================================================
    console.log('\n=================== 6. Live Cloudflare Tunnel Verification ===================');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900 });

      console.log(`Navigating to ${TUNNEL_URL}/login`);
      await loginAsPiyush(page, TUNNEL_URL);
      await page.goto(`${TUNNEL_URL}/account?tab=profile`, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForSelector('.profile-details-grid', { timeout: 20000 });
      await sleep(2000);

      const tunnelCheck = await page.evaluate(() => {
        const heroTitle = document.querySelector('.account-hero-title')?.textContent?.trim();
        const cards = Array.from(document.querySelectorAll('.profile-detail-card'));
        const nameCard = cards[0]?.querySelector('.profile-detail-value')?.textContent?.trim();
        const emailCard = cards[1]?.querySelector('.profile-detail-value')?.textContent?.trim();
        const docScrollWidth = document.documentElement.scrollWidth;
        const docClientWidth = document.documentElement.clientWidth;

        return {
          heroTitle,
          nameCard,
          emailCard,
          horizScroll: docScrollWidth > docClientWidth + 1,
        };
      });

      console.log('Cloudflare Tunnel State:');
      console.log('  Hero Title:', tunnelCheck.heroTitle);
      console.log('  Full Name Card:', tunnelCheck.nameCard);
      console.log('  Email Card:', tunnelCheck.emailCard);
      console.log('  Horizontal Scroll:', tunnelCheck.horizScroll);

      const shotTunnel = path.join(screenshotsDir, 'cloudflare_tunnel_profile_enhanced.png');
      await page.screenshot({ path: shotTunnel, fullPage: false });
      copyArtifact(shotTunnel, 'cloudflare_tunnel_profile_enhanced.png');

      testResults.tunnelCheck = tunnelCheck;
      await context.close();
    }

    console.log('\n=================== VERIFICATION SUMMARY ===================');
    const p1 = testResults.unnamedState.nameCardValue === 'Not provided' && testResults.unnamedState.heroTitle === 'Operations Staff';
    const p2 = testResults.afterSaveState.nameCardValue === 'Piyush Waghmare' && testResults.afterSaveState.heroTitle === 'Piyush Waghmare';
    const p3 = testResults.afterReloadState.nameCardValue === 'Piyush Waghmare' && testResults.afterReloadState.heroTitle === 'Piyush Waghmare';
    const p4 = testResults.custState.nameCard === 'Test Customer' && testResults.custState.heroTitle === 'Test Customer';
    const p5 = testResults.vpMetrics.every((v) => v.pass);
    const p6 = !testResults.tunnelCheck.horizScroll;

    console.log(`1. Unnamed Account "Not provided" Display: ${p1 ? 'PASS' : 'FAIL'}`);
    console.log(`2. Edit & Save Name via UI: ${p2 ? 'PASS' : 'FAIL'}`);
    console.log(`3. Persistence After Browser Reload: ${p3 ? 'PASS' : 'FAIL'}`);
    console.log(`4. Existing Name Presentation (Customer): ${p4 ? 'PASS' : 'FAIL'}`);
    console.log(`5. Multi-Viewport Layout & Email Wrapping (No Scroll/Overflow): ${p5 ? 'PASS' : 'FAIL'}`);
    console.log(`6. Live Cloudflare Tunnel Verification: ${p6 ? 'PASS' : 'FAIL'}`);

    if (p1 && p2 && p3 && p4 && p5 && p6) {
      console.log('\n>>> ALL CHECKS PASSED SUCCESSFULLY! <<<');
    } else {
      console.error('\n>>> SOME CHECKS FAILED! <<<');
      process.exit(1);
    }

  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Error in profile verification:', err);
  process.exit(1);
});
