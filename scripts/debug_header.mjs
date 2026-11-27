import puppeteer from 'puppeteer-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function inspect(width) {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', `--window-size=${width},800`]
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height: 800 });

  // Login as admin first
  await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle2' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_USERNAME || 'admin'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/auth/login/') && r.status() === 200),
    page.click('button[type="submit"]')
  ]);
  await new Promise(r => setTimeout(r, 1000));

  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1000));

  const info = await page.evaluate(() => {
    const inner = document.querySelector('.navbar-custom-inner');
    const brand = document.querySelector('.navbar-brand-group');
    const navList = document.querySelector('.navbar-nav-list');
    const actions = document.querySelector('.navbar-actions');
    const adminLink = Array.from(document.querySelectorAll('.nav-link')).find(el => el.innerText.includes('Admin Panel'));
    const searchForm = document.querySelector('.navbar-search-form');

    const getBox = el => el ? {
      left: el.getBoundingClientRect().left,
      right: el.getBoundingClientRect().right,
      width: el.getBoundingClientRect().width,
    } : null;

    return {
      windowWidth: window.innerWidth,
      inner: getBox(inner),
      brand: getBox(brand),
      navList: getBox(navList),
      adminLink: getBox(adminLink),
      searchForm: getBox(searchForm),
      actions: getBox(actions),
      links: Array.from(document.querySelectorAll('.navbar-nav-list li')).map(li => ({
        text: li.innerText.trim(),
        width: li.getBoundingClientRect().width,
        left: li.getBoundingClientRect().left,
        right: li.getBoundingClientRect().right,
      }))
    };
  });

  console.log(`\n================ Viewport Width: ${width} ================`);
  console.log('Brand width:', info.brand?.width);
  console.log('NavList width:', info.navList?.width, 'NavList right:', info.navList?.right);
  console.log('Actions left:', info.actions?.left, 'SearchForm left:', info.searchForm?.left);
  console.log('AdminLink left:', info.adminLink?.left, 'right:', info.adminLink?.right);
  if (info.adminLink && info.actions) {
    const overlap = info.adminLink.right - info.actions.left;
    console.log('COLLISION?', overlap > 0 ? `YES! Overlap by ${overlap.toFixed(1)}px` : 'NO (clean)');
  }
  console.log('All Nav links:', info.links.map(l => `${l.text} [${l.left.toFixed(0)}-${l.right.toFixed(0)}]`).join(' | '));
  await browser.close();
}

async function main() {
  await inspect(1600);
  await inspect(1440);
  await inspect(1366);
  await inspect(1280);
  await inspect(1024);
  await inspect(822);
}

main().catch(console.error);
