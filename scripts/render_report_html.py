import markdown
from pathlib import Path

base_dir = Path(r'C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation')
md_path = base_dir / 'docs' / 'CHOCOCANDY_COMPLETE_QA_SECURITY_AUDIT.md'
html_path = base_dir / 'docs' / 'audit_report.html'

with open(md_path, 'r', encoding='utf-8') as f:
    text = f.read()

# Convert markdown with tables and fenced code extensions
html_body = markdown.markdown(text, extensions=['tables', 'fenced_code', 'codehilite'])

full_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>CHOCOCANDY (ದಾವಣಗೆರೆ) — Complete Application Testing & Security Audit Report</title>
  <style>
    @page {{
      size: A4;
      margin: 18mm 15mm 20mm 15mm;
      @bottom-right {{
        content: "Page " counter(page);
        font-size: 8pt;
        color: #718096;
      }}
    }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #2D3748;
      line-height: 1.55;
      font-size: 9.5pt;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
    }}
    h1 {{
      color: #2B0B3F;
      font-size: 19pt;
      font-weight: 800;
      border-bottom: 3px solid #D4AF37;
      padding-bottom: 6px;
      margin-top: 0;
      margin-bottom: 12px;
      line-height: 1.25;
    }}
    h2 {{
      color: #3B1254;
      font-size: 13pt;
      font-weight: 700;
      margin-top: 22px;
      margin-bottom: 8px;
      border-bottom: 1.5px solid #E2E8F0;
      padding-bottom: 4px;
      page-break-after: avoid;
    }}
    h3 {{
      color: #551A8B;
      font-size: 10.5pt;
      font-weight: 600;
      margin-top: 14px;
      margin-bottom: 6px;
      page-break-after: avoid;
    }}
    hr {{
      border: 0;
      height: 1px;
      background: #E2E8F0;
      margin: 16px 0;
    }}
    p, ul, ol {{
      margin-top: 4px;
      margin-bottom: 8px;
    }}
    code {{
      background: #F7FAFC;
      border: 1px solid #E2E8F0;
      padding: 1px 4px;
      border-radius: 4px;
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 8.5pt;
      color: #805AD5;
    }}
    pre {{
      background: #1A0433;
      color: #F7FAFC;
      padding: 10px 14px;
      border-radius: 6px;
      overflow-x: auto;
      font-size: 8pt;
      line-height: 1.45;
      margin: 8px 0;
      page-break-inside: avoid;
    }}
    pre code {{
      background: transparent;
      border: 0;
      color: inherit;
      padding: 0;
    }}
    table {{
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5pt;
      line-height: 1.4;
      margin: 12px 0;
      page-break-inside: avoid;
    }}
    th {{
      background: #2B0B3F;
      color: #FFDF78;
      font-weight: 700;
      text-align: left;
      padding: 6px 8px;
      border: 1px solid #4A1D6D;
    }}
    td {{
      padding: 5px 8px;
      border: 1px solid #CBD5E0;
    }}
    tr:nth-child(even) td {{
      background: #FAF5EE;
    }}
    strong {{
      color: #1A202C;
    }}
  </style>
</head>
<body>
  {html_body}
</body>
</html>
"""

with open(html_path, 'w', encoding='utf-8') as f:
    f.write(full_html)

print("Saved audit_report.html successfully!")
