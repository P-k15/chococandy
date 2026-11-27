import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseDir = 'C:/Users/Lenovo/.gemini/antigravity/scratch/decornxt-recreation';
const artifactDir = 'C:/Users/Lenovo/.gemini/antigravity/brain/133975e6-9e99-4598-9dd3-16a9230918df';

async function convert() {
  const htmlPath = path.join(baseDir, 'docs', 'audit_report.html');
  const pdfDocsPath = path.join(baseDir, 'docs', 'CHOCOCANDY_COMPLETE_QA_SECURITY_AUDIT.pdf');
  const pdfArtifactPath = path.join(artifactDir, 'CHOCOCANDY_COMPLETE_QA_SECURITY_AUDIT.pdf');

  console.log('Launching Chrome...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.goto(`file://${htmlPath}`, { waitUntil: 'load' });

  console.log('Generating PDF...');
  await page.pdf({
    path: pdfDocsPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '18mm', bottom: '20mm', left: '15mm', right: '15mm' }
  });

  console.log('PDF generated at:', pdfDocsPath);

  // Copy to Artifact directory
  fs.copyFileSync(pdfDocsPath, pdfArtifactPath);
  console.log('Copied to artifact dir:', pdfArtifactPath);

  await browser.close();
}

convert().catch(console.error);
