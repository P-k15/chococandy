import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseDir = 'C:/Users/Lenovo/.gemini/antigravity/scratch/decornxt-recreation';
const artifactDir = 'C:/Users/Lenovo/.gemini/antigravity/brain/133975e6-9e99-4598-9dd3-16a9230918df';

async function generatePdf() {
  const mdPath = path.join(baseDir, 'docs', 'CHOCOCANDY_COMPLETE_QA_SECURITY_AUDIT.md');
  const mdContent = fs.readFileSync(mdPath, 'utf-8');

  // Simple clean markdown to HTML conversion for PDF generation
  let htmlBody = mdContent
    .replace(/^# (.*$)/gim, '<h1 class="doc-title">$1</h1>')
    .replace(/^## (.*$)/gim, '<h2 class="section-title">$1</h2>')
    .replace(/^### (.*$)/gim, '<h3 class="sub-title">$1</h3>')
    .replace(/^\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
    .replace(/`([^`]+)`/gim, '<code>$1</code>')
    .replace(/^---$/gim, '<hr class="doc-divider"/>');

  // Convert tables
  const lines = htmlBody.split('\n');
  let inTable = false;
  let tableHtml = '';
  const newLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('|') && line.endsWith('|')) {
      if (!inTable) {
        inTable = true;
        tableHtml = '<div class="table-container"><table>';
        // Header
        const cells = line.split('|').slice(1, -1).map(c => c.trim());
        tableHtml += '<thead><tr>' + cells.map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
        // skip separator line if next
        if (i + 1 < lines.length && lines[i + 1].includes('---')) {
          i++;
        }
      } else {
        const cells = line.split('|').slice(1, -1).map(c => c.trim());
        tableHtml += '<tr>' + cells.map(c => `<td>${c}</td>`).join('') + '</tr>';
      }
    } else {
      if (inTable) {
        inTable = false;
        tableHtml += '</tbody></table></div>';
        newLines.push(tableHtml);
      }
      newLines.push(line);
    }
  }
  if (inTable) {
    tableHtml += '</tbody></table></div>';
    newLines.push(tableHtml);
  }

  // Convert code blocks
  let finalHtml = newLines.join('\n');
  finalHtml = finalHtml.replace(/```([\s\S]*?)```/gm, '<pre><code>$1</code></pre>');
  finalHtml = finalHtml.replace(/<\/pre>\n/gm, '</pre>');

  const styledHtml = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <title>CHOCOCANDY Complete Application QA & Security Audit</title>
    <style>
      @page {
        size: A4;
        margin: 20mm 15mm 20mm 15mm;
        @bottom-right {
          content: "Page " counter(page);
          font-size: 8pt;
          color: #718096;
        }
      }
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        color: #2D3748;
        line-height: 1.6;
        font-size: 9.5pt;
        background: #FFFFFF;
      }
      .doc-title {
        color: #2B0B3F;
        font-size: 19pt;
        font-weight: 800;
        border-bottom: 3px solid #D4AF37;
        padding-bottom: 6px;
        margin-top: 0;
        margin-bottom: 12px;
      }
      .section-title {
        color: #3B1254;
        font-size: 13pt;
        font-weight: 700;
        margin-top: 22px;
        margin-bottom: 8px;
        border-bottom: 1.5px solid #E2E8F0;
        padding-bottom: 4px;
        page-break-after: avoid;
      }
      .sub-title {
        color: #551A8B;
        font-size: 10.5pt;
        font-weight: 600;
        margin-top: 14px;
        margin-bottom: 6px;
        page-break-after: avoid;
      }
      .doc-divider {
        border: 0;
        height: 1px;
        background: #E2E8F0;
        margin: 16px 0;
      }
      p, ul, ol {
        margin-top: 4px;
        margin-bottom: 8px;
      }
      code {
        background: #F7FAFC;
        border: 1px solid #E2E8F0;
        padding: 1px 4px;
        border-radius: 4px;
        font-family: 'Consolas', 'Courier New', monospace;
        font-size: 8.5pt;
        color: #805AD5;
      }
      pre {
        background: #1A0433;
        color: #F7FAFC;
        padding: 10px 14px;
        border-radius: 6px;
        overflow-x: auto;
        font-size: 8pt;
        line-height: 1.45;
        margin: 8px 0;
        page-break-inside: avoid;
      }
      pre code {
        background: transparent;
        border: 0;
        color: inherit;
        padding: 0;
      }
      .table-container {
        margin: 10px 0;
        page-break-inside: avoid;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 8.5pt;
        line-height: 1.4;
      }
      th {
        background: #2B0B3F;
        color: #FFDF78;
        font-weight: 700;
        text-align: left;
        padding: 6px 8px;
        border: 1px solid #4A1D6D;
      }
      td {
        padding: 5px 8px;
        border: 1px solid #CBD5E0;
      }
      tr:nth-child(even) td {
        background: #FAF5EE;
      }
      strong {
        color: #1A202C;
      }
      .badge-pass {
        background: #DEF7EC;
        color: #03543F;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: 700;
      }
    </style>
  </head>
  <body>
    ${finalHtml}
  </body>
  </html>
  `;

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setContent(styledHtml, { waitUntil: 'load' });

  const pdfDocsPath = path.join(baseDir, 'docs', 'CHOCOCANDY_COMPLETE_QA_SECURITY_AUDIT.pdf');
  const pdfArtifactPath = path.join(artifactDir, 'CHOCOCANDY_COMPLETE_QA_SECURITY_AUDIT.pdf');

  await page.pdf({
    path: pdfDocsPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' }
  });

  console.log('Saved PDF to docs:', pdfDocsPath);

  // Copy to Artifact directory as well
  fs.copyFileSync(pdfDocsPath, pdfArtifactPath);
  console.log('Copied PDF to artifact dir:', pdfArtifactPath);

  await browser.close();
}

generatePdf().catch(console.error);
