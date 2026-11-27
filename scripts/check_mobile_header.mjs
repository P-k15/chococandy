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
  await page.setViewport({ width: 390, height: 844, isMobile: true });
  await page.goto(BASE_URL, { waitUntil: 'networkidle2' });

  // Get computed styles of mobile brand latin & kannada
  const brandInfo = await page.evaluate(() => {
    const latin = document.querySelector('.mobile-brand-latin');
    const kannada = document.querySelector('.mobile-brand-kannada');
    const appBar = document.querySelector('.mobile-app-bar');
    return {
      hasLatin: !!latin,
      hasKannada: !!kannada,
      latinColor: latin ? window.getComputedStyle(latin).color : null,
      latinBackground: latin ? window.getComputedStyle(latin).background : null,
      latinTextFillColor: latin ? window.getComputedStyle(latin).webkitTextFillColor : null,
      kannadaColor: kannada ? window.getComputedStyle(kannada).color : null,
      kannadaTextFillColor: kannada ? window.getComputedStyle(kannada).webkitTextFillColor : null,
      appBarBg: appBar ? window.getComputedStyle(appBar).background : null,
    };
  });

  console.log('Mobile Brand Info:', JSON.stringify(brandInfo, null, 2));

  const screenshotPath = path.join(ARTIFACT_DIR, 'current_mobile_header_verification.png');
  await page.screenshot({ path: screenshotPath, fullPage: false });
  console.log('Saved screenshot to:', screenshotPath);

  await browser.close();
}

run().catch(console.error);
