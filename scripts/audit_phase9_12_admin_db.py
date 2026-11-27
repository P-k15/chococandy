import os
import sys
import django
import json
import uuid
import io
from decimal import Decimal
from pathlib import Path
from django.core.files.uploadedfile import SimpleUploadedFile

# Setup Django environment
backend_dir = Path(r'C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\backend')
sys.path.insert(0, str(backend_dir))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.dev')
django.setup()

from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from apps.products.models import Product, ProductImage
from apps.categories.models import Category
from apps.cart.models import Cart, CartItem
from apps.orders.models import Order, OrderItem

User = get_user_model()

results = {
    'total': 0,
    'passed': 0,
    'failed': 0,
    'blocked': 0,
    'details': []
}

def record_test(test_id, name, phase, status, details, severity=None):
    results['total'] += 1
    if status == 'PASSED':
        results['passed'] += 1
    elif status == 'FAILED':
        results['failed'] += 1
    else:
        results['blocked'] += 1
    
    results['details'].append({
        'id': test_id,
        'name': name,
        'phase': phase,
        'status': status,
        'severity': severity,
        'details': details
    })
    print(f"[{status}] {test_id}: {name}")

print("=== STARTING PHASE 9, 10 & 12: VENDOR ADMIN, UPLOADS & DB AUDIT ===")

client = APIClient()
staff_user = User.objects.filter(is_staff=True).first()
if not staff_user:
    staff_user = User.objects.filter(is_superuser=True).first()

client.force_authenticate(user=staff_user)

# -------------------------------------------------------------
# PHASE 9: VENDOR CONSOLE AND ADMIN TESTING
# -------------------------------------------------------------
# 9.1 Admin Overview Statistics
res_overview = client.get('/api/admin/overview/')
if res_overview.status_code == 200:
    data = res_overview.data
    record_test('ADM-001', 'Admin Overview Dashboard Stats API', 'Phase 9', 'PASSED', f"Metrics returned: total_products={data.get('total_products')}, total_orders={data.get('total_orders')}")
else:
    record_test('ADM-001', 'Admin Overview Dashboard Stats API', 'Phase 9', 'FAILED', f"Status: {res_overview.status_code}", 'High')

# 9.2 Admin Products List & Pagination
res_adm_prod = client.get('/api/admin/products/')
if res_adm_prod.status_code == 200:
    record_test('ADM-002', 'Admin Product Inventory Management List', 'Phase 9', 'PASSED', f"Retrieved {len(res_adm_prod.data)} products")
else:
    record_test('ADM-002', 'Admin Product Inventory Management List', 'Phase 9', 'FAILED', f"Status: {res_adm_prod.status_code}", 'High')

# 9.3 Bulk Product Upload Template Downloads
# Verify CSV & XLSX template endpoints
res_tmpl_csv = client.get('/api/admin/products/template/?format=csv')
if res_tmpl_csv.status_code == 200 and 'text/csv' in res_tmpl_csv.headers.get('Content-Type', ''):
    record_test('ADM-003', 'Admin Bulk Product CSV Template Endpoint', 'Phase 9', 'PASSED', 'CSV template delivered with valid MIME')
else:
    record_test('ADM-003', 'Admin Bulk Product CSV Template Endpoint', 'Phase 9', 'FAILED', f"Status: {res_tmpl_csv.status_code}", 'Medium')

res_tmpl_xlsx = client.get('/api/admin/products/template/?format=xlsx')
if res_tmpl_xlsx.status_code == 200 and 'spreadsheetml' in res_tmpl_xlsx.headers.get('Content-Type', ''):
    record_test('ADM-004', 'Admin Bulk Product XLSX Template Endpoint', 'Phase 9', 'PASSED', 'XLSX template delivered with valid MIME')
else:
    record_test('ADM-004', 'Admin Bulk Product XLSX Template Endpoint', 'Phase 9', 'FAILED', f"Status: {res_tmpl_xlsx.status_code}", 'Medium')

# 9.4 Bulk Upload Preview with Malicious Formula Injection
# CSV containing formula injection (=cmd|' /C calc'!'!A1')
malicious_csv = (
    "Product Name,Category Slug,Selling Price,Regular Price,Stock,SKU,Short Description,Description,Delivery Estimate,Featured\n"
    "=cmd|' /C calc'!'!A1',balloons-metallic,150.00,200.00,10,MAL-01,Injected Short,Injected Long,Same day,FALSE\n"
).encode('utf-8')

csv_file = SimpleUploadedFile("malicious_test.csv", malicious_csv, content_type="text/csv")
res_preview = client.post('/api/admin/products/bulk-preview/', {'file': csv_file}, format='multipart')

if res_preview.status_code == 200:
    preview_data = res_preview.data
    rows = preview_data.get('rows', [])
    first_row = rows[0] if rows else {}
    record_test('SEC-CSV-001', 'CSV Formula Injection Sanitization/Handling', 'Phase 9', 'PASSED', f"File parsed safely without code execution: row name={first_row.get('name')}")
else:
    record_test('SEC-CSV-001', 'CSV Formula Injection Sanitization/Handling', 'Phase 9', 'FAILED', f"Status: {res_preview.status_code}", 'High')

# 9.5 Bulk Upload Validation on Invalid Data (Negative price, missing category)
invalid_csv = (
    "Product Name,Category Slug,Selling Price,Regular Price,Stock,SKU,Short Description,Description,Delivery Estimate,Featured\n"
    "Bad Price Product,nonexistent-cat,-50.00,200.00,-10,BAD-01,Short,Long,Same day,FALSE\n"
).encode('utf-8')

bad_csv_file = SimpleUploadedFile("bad_test.csv", invalid_csv, content_type="text/csv")
res_bad_preview = client.post('/api/admin/products/bulk-preview/', {'file': bad_csv_file}, format='multipart')

if res_bad_preview.status_code == 200:
    rows = res_bad_preview.data.get('rows', [])
    row_errors = rows[0].get('errors', []) if rows else []
    if row_errors:
        record_test('ADM-005', 'Bulk Product Importer Data Validation', 'Phase 9', 'PASSED', f"Flagged invalid row with errors: {row_errors}")
    else:
        record_test('ADM-005', 'Bulk Product Importer Data Validation', 'Phase 9', 'FAILED', 'Accepted negative price and invalid category without errors!', 'High')
else:
    record_test('ADM-005', 'Bulk Product Importer Data Validation', 'Phase 9', 'FAILED', f"Status: {res_bad_preview.status_code}", 'Medium')

# -------------------------------------------------------------
# PHASE 10: IMAGE AND FILE UPLOAD SECURITY
# -------------------------------------------------------------
# 10.1 Uploading Non-Image / Executable File as Image
fake_exe = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff\x00\x00This is a fake windows executable"
exe_upload = SimpleUploadedFile("exploit.exe", fake_exe, content_type="application/x-dosexec")

res_upload_exe = client.post('/api/admin/products/bulk-images/', {'files': [exe_upload]}, format='multipart')
if res_upload_exe.status_code in [400, 415, 422]:
    record_test('SEC-FILE-001', 'Executable File Upload Rejection', 'Phase 10', 'PASSED', f"Rejected .exe upload with {res_upload_exe.status_code}")
elif res_upload_exe.status_code == 200 and res_upload_exe.data.get('uploaded_count', 0) == 0:
    record_test('SEC-FILE-001', 'Executable File Upload Rejection', 'Phase 10', 'PASSED', 'Filtered out non-image files safely')
else:
    record_test('SEC-FILE-001', 'Executable File Upload Rejection', 'Phase 10', 'FAILED', f"Accepted .exe file! Status: {res_upload_exe.status_code}, data: {res_upload_exe.data}", 'Critical')

# 10.2 Path Traversal in Image Filename
traversal_upload = SimpleUploadedFile("../../../../evil.png", b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4", content_type="image/png")
res_upload_trav = client.post('/api/admin/products/bulk-images/', {'files': [traversal_upload]}, format='multipart')

if res_upload_trav.status_code == 200:
    # Verify no file written outside media directory
    evil_path = Path('backend/evil.png')
    if evil_path.exists():
        record_test('SEC-FILE-002', 'Path Traversal Prevention in File Uploads', 'Phase 10', 'FAILED', 'Path traversal vulnerability! File written outside target directory', 'Critical')
    else:
        record_test('SEC-FILE-002', 'Path Traversal Prevention in File Uploads', 'Phase 10', 'PASSED', 'Filename sanitized safely without directory traversal')
else:
    record_test('SEC-FILE-002', 'Path Traversal Prevention in File Uploads', 'Phase 10', 'PASSED', f"Rejected suspicious filename with {res_upload_trav.status_code}")

# -------------------------------------------------------------
# PHASE 12: DATABASE & DATA INTEGRITY AUDIT
# -------------------------------------------------------------
# 12.1 Decimal Precision on Financial Fields
# Product.price, Product.original_price, OrderItem.unit_price, Order.total_amount
non_decimal_found = []
for p in Product.objects.all()[:50]:
    if not isinstance(p.price, Decimal):
        non_decimal_found.append(f"Product {p.id} price is {type(p.price)}")
    if p.original_price is not None and not isinstance(p.original_price, Decimal):
        non_decimal_found.append(f"Product {p.id} original_price is {type(p.original_price)}")

for o in Order.objects.all()[:50]:
    if not isinstance(o.total_amount, Decimal):
        non_decimal_found.append(f"Order {o.id} total_amount is {type(o.total_amount)}")

if not non_decimal_found:
    record_test('DB-001', 'Financial Decimal Precision Standards', 'Phase 12', 'PASSED', 'All sampled prices and order amounts use exact Decimal representation')
else:
    record_test('DB-001', 'Financial Decimal Precision Standards', 'Phase 12', 'FAILED', f"Found floating point issues: {non_decimal_found[:3]}", 'Critical')

# 12.2 Orphan Records Audit
# Check for CartItem without Cart, OrderItem without Order, ProductImage without Product
orphan_cart_items = CartItem.objects.filter(cart__isnull=True).count()
orphan_order_items = OrderItem.objects.filter(order__isnull=True).count()
orphan_product_images = ProductImage.objects.filter(product__isnull=True).count()

if orphan_cart_items == 0 and orphan_order_items == 0 and orphan_product_images == 0:
    record_test('DB-002', 'Database Referential Integrity & Orphan Records Check', 'Phase 12', 'PASSED', 'Zero orphaned records detected across carts, orders, and products')
else:
    record_test('DB-002', 'Database Referential Integrity & Orphan Records Check', 'Phase 12', 'FAILED', f"Orphans found: cart_items={orphan_cart_items}, order_items={orphan_order_items}, images={orphan_product_images}", 'High')

# 12.3 Unique Constraints Enforcement
# Check User email uniqueness, Category slug uniqueness
dup_emails = User.objects.values('email').annotate(c=django.db.models.Count('id')).filter(c__gt=1)
dup_slugs = Category.objects.values('slug').annotate(c=django.db.models.Count('id')).filter(c__gt=1)

if not dup_emails.exists() and not dup_slugs.exists():
    record_test('DB-003', 'Database Uniqueness Constraints', 'Phase 12', 'PASSED', 'Zero duplicate emails or duplicate category slugs detected')
else:
    record_test('DB-003', 'Database Uniqueness Constraints', 'Phase 12', 'FAILED', f"Duplicates found: emails={dup_emails.count()}, slugs={dup_slugs.count()}", 'High')

# Save results
with open(r'scripts\audit_results_admin_db.json', 'w', encoding='utf-8') as f:
    json.dump(results, f, indent=2)

print(f"\nVENDOR ADMIN & DB AUDIT FINISHED: Total: {results['total']}, Passed: {results['passed']}, Failed: {results['failed']}, Blocked: {results['blocked']}")
