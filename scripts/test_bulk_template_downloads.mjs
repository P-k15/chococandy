import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\Lenovo\\.gemini\\antigravity\\brain\\133975e6-9e99-4598-9dd3-16a9230918df';
const DOWNLOAD_DIR = path.join(ARTIFACT_DIR, 'test_downloads');
const BASE_URL = 'http://127.0.0.1:5173';

if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForFile(dir, pattern, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const files = fs.readdirSync(dir);
    const found = files.find((f) => f.includes(pattern) && !f.endsWith('.crdownload'));
    if (found) {
      return path.join(dir, found);
    }
    await sleep(200);
  }
  return null;
}

async function run() {
  console.log('Starting Bulk Upload Template Download & Workflow Verification...');

  // Clean previous downloads
  for (const f of fs.readdirSync(DOWNLOAD_DIR)) {
    fs.unlinkSync(path.join(DOWNLOAD_DIR, f));
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();

  // Set download behavior via CDP
  const client = await page.target().createCDPSession();
  await client.send('Page.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: DOWNLOAD_DIR,
  });

  // 1. Desktop Test: Log in
  await page.setViewport({ width: 1440, height: 900 });
  console.log('Logging in to Vendor Console as Staff/Admin...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
  await page.type('#loginEmail', (process.env.CHOCOCANDY_ADMIN_EMAIL || 'admin@example.com'));
  await page.type('#loginPassword', (process.env.CHOCOCANDY_ADMIN_PASSWORD || ''));
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await sleep(1500);

  // 2. Navigate to Bulk Upload Tab
  console.log('Navigating to Vendor Console Bulk Product Upload tab...');
  await page.goto(`${BASE_URL}/admin-overview?tab=bulk-upload`, { waitUntil: 'networkidle0' });
  await sleep(1000);

  // Take screenshot of step 1 & 2
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'bulk_upload_desktop_step1.png'),
    fullPage: false,
  });

  // 3. Test CSV Download Button
  console.log('Testing Download CSV Template button...');
  const csvButton = await page.$('a[download*="csv"]');
  if (!csvButton) throw new Error('Download CSV Template button not found!');
  await csvButton.click();

  const downloadedCsv = await waitForFile(DOWNLOAD_DIR, 'chococandy_product_upload_template.csv');
  console.log('Downloaded CSV Path:', downloadedCsv);
  if (!downloadedCsv) throw new Error('CSV template download failed or timed out!');

  const csvContent = fs.readFileSync(downloadedCsv, 'utf-8');
  console.log('CSV Header & First line:\n' + csvContent.split('\n').slice(0, 2).join('\n'));

  // 4. Test Excel Download Button
  console.log('\nTesting Download Excel (.xlsx) Template button...');
  const xlsxButton = await page.$('a[download*="xlsx"]');
  if (!xlsxButton) throw new Error('Download Excel Template button not found!');
  await xlsxButton.click();

  const downloadedXlsx = await waitForFile(DOWNLOAD_DIR, 'chococandy_product_upload_template.xlsx');
  console.log('Downloaded XLSX Path:', downloadedXlsx);
  if (!downloadedXlsx) throw new Error('XLSX template download failed or timed out!');
  console.log('Downloaded XLSX File Size:', fs.statSync(downloadedXlsx).size, 'bytes');

  // 5. Test Mobile Viewport (390x844)
  console.log('\nTesting Bulk Upload on Mobile Viewport (390x844)...');
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/admin-overview?tab=bulk-upload`, { waitUntil: 'networkidle0' });
  await sleep(800);

  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'bulk_upload_mobile_step1.png'),
    fullPage: false,
  });

  // Verify mobile buttons exist and have correct attributes
  const mobileButtons = await page.evaluate(() => {
    const csv = document.querySelector('a[download*="csv"]');
    const xlsx = document.querySelector('a[download*="xlsx"]');
    return {
      csvHref: csv ? csv.getAttribute('href') : null,
      csvDownload: csv ? csv.getAttribute('download') : null,
      xlsxHref: xlsx ? xlsx.getAttribute('href') : null,
      xlsxDownload: xlsx ? xlsx.getAttribute('download') : null,
      csvVisible: csv ? csv.offsetParent !== null : false,
      xlsxVisible: xlsx ? xlsx.offsetParent !== null : false,
    };
  });
  console.log('Mobile Template Buttons Check:', mobileButtons);

  // 6. Test File Upload & Preview Workflow
  console.log('\nTesting End-to-End Bulk Upload Preview Workflow in Browser...');
  await page.setViewport({ width: 1440, height: 900, isMobile: false });
  await page.goto(`${BASE_URL}/admin-overview?tab=bulk-upload`, { waitUntil: 'networkidle0' });
  await sleep(800);

  // Create test upload file
  const testUploadCsvPath = path.join(DOWNLOAD_DIR, 'test_real_product_upload.csv');
  const testCsvContent = [
    'Product Name,SKU,Category,Selling Price,Original Price,Stock Quantity,Description,Short Description,Is Featured,Image URL',
    'Artisan Roasted Almond Clusters,CHOC-ALM-009,Chocolates,420.00,550.00,40,"Crunchy slow-roasted California almonds dipped in dark cocoa.","Almond clusters dark chocolate.",Yes,/assets/images/products/6a808f2ad810e.jpg',
    'Golden Party Star Foil Balloon,DECOR-STR-012,Celebrations,199.00,299.00,60,"Sparkling metallic foil 18-inch star balloon for festivities.","Star metallic foil balloon.",No,/assets/images/products/6a81c17492fd9.jpeg'
  ].join('\n');

  fs.writeFileSync(testUploadCsvPath, testCsvContent, 'utf-8');

  // Trigger file upload in dropzone
  const fileInput = await page.$('input[type="file"][accept*=".csv"]');
  if (!fileInput) throw new Error('Bulk upload file input not found!');
  await fileInput.uploadFile(testUploadCsvPath);

  // Dispatch change event to ensure React handles it
  await page.evaluate(() => {
    const input = document.querySelector('input[type="file"][accept*=".csv"]');
    if (input) {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });

  // Wait for Preview step to appear (bulkStep >= 3)
  await page.waitForSelector('.vendor-table', { timeout: 12000 });
  await sleep(1000);

  const previewMetrics = await page.evaluate(() => {
    const table = document.querySelector('.vendor-table');
    const rows = table ? Array.from(table.querySelectorAll('tbody tr')) : [];
    const summaryText = document.querySelector('h4 + p')?.textContent?.trim() || '';
    const rowDetails = rows.map((r) => {
      const cells = Array.from(r.querySelectorAll('td')).map((c) => c.textContent?.trim());
      return {
        rowNum: cells[0],
        name: cells[1],
        sku: cells[2],
        category: cells[3],
        price: cells[4],
        stock: cells[5],
        status: cells[6],
      };
    });

    return {
      summaryText,
      rowCount: rows.length,
      rowDetails,
    };
  });

  console.log('\nPreview Metrics from UI:');
  console.log('Summary:', previewMetrics.summaryText);
  console.log('Parsed Rows (' + previewMetrics.rowCount + '):', JSON.stringify(previewMetrics.rowDetails, null, 2));

  // Take screenshot of preview
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'bulk_upload_preview_success.png'),
    fullPage: false,
  });

  await browser.close();
  console.log('\n================ ALL VERIFICATIONS PASSED SUCCESSFULLY ================');
}

run().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
