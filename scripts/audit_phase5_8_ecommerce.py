import os
import sys
import django
import json
import uuid
from decimal import Decimal
from pathlib import Path

# Setup Django environment
backend_dir = Path(r'C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\backend')
sys.path.insert(0, str(backend_dir))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.dev')
django.setup()

from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from apps.products.models import Product
from apps.categories.models import Category
from apps.cart.models import Cart, CartItem, Coupon
from apps.orders.models import Order, OrderItem, Address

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

print("=== STARTING PHASE 5, 6, 7 & 8: E-COMMERCE AUDIT ===")

client = APIClient()

# -------------------------------------------------------------
# PHASE 5: PRODUCT CATALOG AUDIT
# -------------------------------------------------------------
# 5.1 Product Listing
res_prod_list = client.get('/api/products/')
if res_prod_list.status_code == 200:
    data = res_prod_list.data
    count = data.get('count', len(data.get('results', [])))
    record_test('CAT-001', 'Product Catalog Listing API', 'Phase 5', 'PASSED', f'Retrieved {count} products with pagination')
else:
    record_test('CAT-001', 'Product Catalog Listing API', 'Phase 5', 'FAILED', f'Status: {res_prod_list.status_code}', 'High')

# 5.2 Category Filter
cat = Category.objects.filter(is_active=True).first()
if cat:
    res_cat_filter = client.get(f'/api/products/?category={cat.slug}')
    if res_cat_filter.status_code == 200:
        record_test('CAT-002', f'Product Filtering by Category ({cat.slug})', 'Phase 5', 'PASSED', f'Filter returned status 200')
    else:
        record_test('CAT-002', f'Product Filtering by Category ({cat.slug})', 'Phase 5', 'FAILED', f'Status: {res_cat_filter.status_code}', 'Medium')

# 5.3 Product Search (Valid, Special chars, SQL Injection attempts)
search_queries = [
    ('Balloon', 200, 'Valid keyword'),
    ('test<script>alert(1)</script>', 200, 'XSS attempt'),
    ("chocolate' OR '1'='1' --", 200, 'SQL injection attempt'),
    ('NonExistentProductKeyword99999', 200, 'Empty results search')
]

for q, expected_status, q_type in search_queries:
    res_search = client.get(f'/api/products/search/?q={q}')
    if res_search.status_code == expected_status:
        record_test(f'CAT-SRCH-{q_type}', f'Product Search ({q_type})', 'Phase 5', 'PASSED', f'Handled query safely: {res_search.status_code}')
    else:
        record_test(f'CAT-SRCH-{q_type}', f'Product Search ({q_type})', 'Phase 5', 'FAILED', f'Status: {res_search.status_code}', 'High')

# 5.4 Product Detail by Slug and UUID
sample_product = Product.objects.filter(is_active=True).first()
if sample_product:
    res_detail_slug = client.get(f'/api/products/{sample_product.slug}/')
    if res_detail_slug.status_code == 200 and res_detail_slug.data.get('id') == str(sample_product.id):
        record_test('CAT-003', 'Product Detail by Slug', 'Phase 5', 'PASSED', f'Resolved product: {sample_product.name}')
    else:
        record_test('CAT-003', 'Product Detail by Slug', 'Phase 5', 'FAILED', f'Status: {res_detail_slug.status_code}', 'High')

    res_detail_uuid = client.get(f'/api/products/{sample_product.id}/')
    if res_detail_uuid.status_code == 200 and res_detail_uuid.data.get('slug') == sample_product.slug:
        record_test('CAT-004', 'Product Detail by UUID Identifier', 'Phase 5', 'PASSED', 'Resolved by UUID')
    else:
        record_test('CAT-004', 'Product Detail by UUID Identifier', 'Phase 5', 'FAILED', f'Status: {res_detail_uuid.status_code}', 'Medium')

# -------------------------------------------------------------
# PHASE 6: CART, WISHLIST & COUPON AUDIT
# -------------------------------------------------------------
# Create an isolated test customer
ecom_test_email = f"ecom_audit_{uuid.uuid4().hex[:8]}@example.com"
ecom_user = User.objects.create_user(
    username=f"ecom_{uuid.uuid4().hex[:12]}",
    email=ecom_test_email,
    password="EcomPassword@123",
    first_name="Ecom",
    last_name="Auditor"
)

client.force_authenticate(user=ecom_user)

# 6.1 View Empty Cart
res_cart = client.get('/api/cart/')
if res_cart.status_code == 200 and res_cart.data.get('items') == []:
    record_test('CART-001', 'Empty Cart Retrieval', 'Phase 6', 'PASSED', 'Empty cart initialized correctly')
else:
    record_test('CART-001', 'Empty Cart Retrieval', 'Phase 6', 'FAILED', f'Status: {res_cart.status_code}', 'Medium')

# 6.2 Add Item to Cart
res_add_item = client.post('/api/cart/items/', {
    'product_id': str(sample_product.id),
    'quantity': 2
}, format='json')

if res_add_item.status_code in [200, 201]:
    cart_item_id = res_add_item.data.get('items', [{}])[0].get('id') or res_add_item.data.get('id')
    record_test('CART-002', 'Add Product to Cart', 'Phase 6', 'PASSED', f'Added 2 units of {sample_product.name}')
else:
    cart_item_id = None
    record_test('CART-002', 'Add Product to Cart', 'Phase 6', 'FAILED', f'Status: {res_add_item.status_code}, {res_add_item.data}', 'High')

# 6.3 Invalid Quantity Rejection (0, negative, excessive)
res_neg_qty = client.post('/api/cart/items/', {
    'product_id': str(sample_product.id),
    'quantity': -5
}, format='json')

if res_neg_qty.status_code in [400, 422]:
    record_test('CART-003', 'Negative Quantity Rejection in Cart', 'Phase 6', 'PASSED', f'Rejected with {res_neg_qty.status_code}')
else:
    record_test('CART-003', 'Negative Quantity Rejection in Cart', 'Phase 6', 'FAILED', f'Accepted negative quantity: {res_neg_qty.status_code}', 'Critical')

# 6.4 Coupon Validation (Invalid coupon, below min order, valid coupon)
# Invalid coupon
res_bad_coupon = client.post('/api/coupons/validate/', {
    'code': 'INVALID_COUPON_XYZ'
}, format='json')

if res_bad_coupon.status_code in [400, 404]:
    record_test('COUPON-001', 'Invalid Coupon Code Rejection', 'Phase 6', 'PASSED', f'Correctly rejected invalid coupon: {res_bad_coupon.status_code}')
else:
    record_test('COUPON-001', 'Invalid Coupon Code Rejection', 'Phase 6', 'FAILED', f'Allowed invalid coupon: {res_bad_coupon.status_code}', 'High')

# Coupon below min order (FREE30 requires 499, 2 * 99 = 198)
res_min_coupon = client.post('/api/cart/coupon/', {
    'code': 'FREE30'
}, format='json')

if res_min_coupon.status_code in [400, 422]:
    record_test('COUPON-002', 'Minimum Cart Value Enforcement for Coupon', 'Phase 6', 'PASSED', 'Enforced minimum cart value requirement (Rs 499)')
else:
    record_test('COUPON-002', 'Minimum Cart Value Enforcement for Coupon', 'Phase 6', 'FAILED', f'Coupon applied below minimum value: {res_min_coupon.status_code}', 'High')

# 6.5 Wishlist
res_wish_add = client.post('/api/wishlist/items/', {
    'product_id': str(sample_product.id)
}, format='json')

if res_wish_add.status_code in [200, 201]:
    record_test('WISH-001', 'Add Product to Wishlist', 'Phase 6', 'PASSED', 'Successfully added to wishlist')
else:
    record_test('WISH-001', 'Add Product to Wishlist', 'Phase 6', 'FAILED', f'Status: {res_wish_add.status_code}', 'Medium')

res_wish_count = client.get('/api/wishlist/count/')
if res_wish_count.status_code == 200 and res_wish_count.data.get('count', 0) >= 1:
    record_test('WISH-002', 'Wishlist Count API', 'Phase 6', 'PASSED', f"Count: {res_wish_count.data.get('count')}")
else:
    record_test('WISH-002', 'Wishlist Count API', 'Phase 6', 'FAILED', f'Status: {res_wish_count.status_code}', 'Low')

# -------------------------------------------------------------
# PHASE 7: ADDRESSES, CHECKOUT & ORDER CREATION
# -------------------------------------------------------------
# 7.1 Address Creation
res_addr = client.post('/api/addresses/', {
    'full_name': 'Ecom Auditor',
    'phone_number': '9876543210',
    'address_line_1': 'Flat 402, Royal Palms, MCC A Block',
    'address_line_2': 'Near Bapuji Hospital',
    'city': 'Davangere',
    'state': 'Karnataka',
    'pincode': '577004',
    'address_type': 'home',
    'is_default': True
}, format='json')

if res_addr.status_code == 201:
    address_id = res_addr.data.get('id')
    record_test('ADDR-001', 'Customer Address Creation', 'Phase 7', 'PASSED', f'Created address ID: {address_id}')
else:
    address_id = None
    record_test('ADDR-001', 'Customer Address Creation', 'Phase 7', 'FAILED', f'Status: {res_addr.status_code}, {res_addr.data}', 'High')

# 7.2 Invalid Pincode Rejection
res_bad_pincode = client.post('/api/addresses/', {
    'full_name': 'Bad Pincode',
    'phone_number': '9876543210',
    'address_line_1': 'Nowhere',
    'city': 'Davangere',
    'state': 'Karnataka',
    'pincode': 'INVALID',
    'address_type': 'home'
}, format='json')

if res_bad_pincode.status_code in [400, 422]:
    record_test('ADDR-002', 'Invalid Pincode Format Validation', 'Phase 7', 'PASSED', 'Rejected invalid pincode')
else:
    record_test('ADDR-002', 'Invalid Pincode Format Validation', 'Phase 7', 'FAILED', f'Accepted invalid pincode: {res_bad_pincode.status_code}', 'Medium')

# 7.3 Checkout Validation
if address_id:
    res_checkout_val = client.post('/api/checkout/validate/', {
        'address_id': str(address_id),
        'store_id': 7,
        'payment_method': 'razorpay'
    }, format='json')
    if res_checkout_val.status_code == 200:
        record_test('CHECKOUT-001', 'Checkout Pre-validation API', 'Phase 7', 'PASSED', f'Valid cart and serviceable address verified')
    else:
        record_test('CHECKOUT-001', 'Checkout Pre-validation API', 'Phase 7', 'FAILED', f'Status: {res_checkout_val.status_code}, {res_checkout_val.data}', 'High')
else:
    record_test('CHECKOUT-001', 'Checkout Pre-validation API', 'Phase 7', 'BLOCKED', 'No address available')

# 7.4 Order Placement
if address_id:
    res_order = client.post('/api/orders/', {
        'address_id': str(address_id),
        'store_id': 7,
        'payment_method': 'razorpay'
    }, format='json')
    
    if res_order.status_code == 201:
        order_data = res_order.data
        order_id = order_data.get('id') or order_data.get('order_number')
        order_total = order_data.get('total_amount')
        record_test('ORDER-001', 'Order Creation from Cart', 'Phase 7', 'PASSED', f'Order created: {order_id}, Total: Rs {order_total}')
        
        # Verify Cart is now cleared
        res_cart_after = client.get('/api/cart/')
        if res_cart_after.data.get('items') == []:
            record_test('ORDER-002', 'Cart Cleared Post-Order Creation', 'Phase 7', 'PASSED', 'Cart emptied after checkout')
        else:
            record_test('ORDER-002', 'Cart Cleared Post-Order Creation', 'Phase 7', 'FAILED', 'Cart items retained after order placement!', 'High')
            
        # 7.5 Customer Order Detail Isolation
        res_order_detail = client.get(f'/api/orders/{order_id}/')
        if res_order_detail.status_code == 200:
            record_test('ORDER-003', 'Customer Order Detail Retrieval', 'Phase 7', 'PASSED', 'Retrieved order details successfully')
        else:
            record_test('ORDER-003', 'Customer Order Detail Retrieval', 'Phase 7', 'FAILED', f'Status: {res_order_detail.status_code}', 'High')
            
        # Verify Another Customer CANNOT access this order (IDOR Prevention)
        other_user = User.objects.create_user(
            username=f"other_{uuid.uuid4().hex[:12]}",
            email=f"other_{uuid.uuid4().hex[:6]}@example.com",
            password="OtherPassword@123"
        )
        client.force_authenticate(user=other_user)
        res_idor = client.get(f'/api/orders/{order_id}/')
        if res_idor.status_code in [403, 404]:
            record_test('SEC-IDOR-001', 'Insecure Direct Object Reference (IDOR) Prevention on Orders', 'Phase 7', 'PASSED', f'Other customer blocked with {res_idor.status_code}')
        else:
            record_test('SEC-IDOR-001', 'Insecure Direct Object Reference (IDOR) Prevention on Orders', 'Phase 7', 'FAILED', f'IDOR VULNERABILITY! Unauthorized customer accessed order with {res_idor.status_code}', 'Critical')
            
        # Switch back to ecom_user
        client.force_authenticate(user=ecom_user)
    else:
        order_id = None
        record_test('ORDER-001', 'Order Creation from Cart', 'Phase 7', 'FAILED', f'Status: {res_order.status_code}, {res_order.data}', 'Critical')
        record_test('ORDER-002', 'Cart Cleared Post-Order Creation', 'Phase 7', 'BLOCKED', 'No order created')
        record_test('ORDER-003', 'Customer Order Detail Retrieval', 'Phase 7', 'BLOCKED', 'No order created')
        record_test('SEC-IDOR-001', 'IDOR Prevention on Orders', 'Phase 7', 'BLOCKED', 'No order created')
else:
    order_id = None
    record_test('ORDER-001', 'Order Creation from Cart', 'Phase 7', 'BLOCKED', 'No address available')

# -------------------------------------------------------------
# PHASE 8: PAYMENT SECURITY AUDIT
# -------------------------------------------------------------
if order_id:
    # 8.1 Create Razorpay Order Payment
    res_pay_create = client.post(f'/api/orders/{order_id}/payment/create/')
    if res_pay_create.status_code in [200, 201]:
        pay_data = res_pay_create.data
        razorpay_order_id = pay_data.get('razorpay_order_id')
        record_test('PAY-001', 'Payment Gateway Order Initialization', 'Phase 8', 'PASSED', f'Initialized Razorpay Order: {razorpay_order_id}')
    elif res_pay_create.status_code == 503 and 'gateway_not_configured' in str(res_pay_create.data):
        record_test('PAY-001', 'Payment Gateway Order Initialization', 'Phase 8', 'BLOCKED', 'Razorpay credentials not yet configured in server environment (Expected per specification)')
    else:
        record_test('PAY-001', 'Payment Gateway Order Initialization', 'Phase 8', 'FAILED', f'Status: {res_pay_create.status_code}, {res_pay_create.data}', 'High')

    # 8.2 Tampered Payment Signature Verification Rejection
    res_tampered_sig = client.post(f'/api/orders/{order_id}/payment/verify/', {
        'razorpay_order_id': 'order_fake_12345',
        'razorpay_payment_id': 'pay_fake_67890',
        'razorpay_signature': 'invalid_forged_hmac_signature'
    }, format='json')
    
    if res_tampered_sig.status_code in [400, 422]:
        record_test('PAY-002', 'Forged Payment Signature Rejection', 'Phase 8', 'PASSED', 'Successfully rejected forged signature')
    else:
        record_test('PAY-002', 'Forged Payment Signature Rejection', 'Phase 8', 'FAILED', f'Accepted fake payment signature! Status: {res_tampered_sig.status_code}', 'Critical')

    # 8.3 Unauthorized Payment Webhook
    client.force_authenticate(user=None)
    res_fake_webhook = client.post('/api/payments/webhook/', {
        'event': 'payment.captured',
        'payload': {'payment': {'entity': {'id': 'pay_test_fake', 'amount': 100}}}
    }, format='json')
    
    if res_fake_webhook.status_code in [400, 401, 403]:
        record_test('PAY-003', 'Unsigned Payment Webhook Rejection', 'Phase 8', 'PASSED', f'Rejected webhook without valid X-Razorpay-Signature: {res_fake_webhook.status_code}')
    else:
        record_test('PAY-003', 'Unsigned Payment Webhook Rejection', 'Phase 8', 'FAILED', f'Accepted unsigned webhook! Status: {res_fake_webhook.status_code}', 'Critical')
else:
    record_test('PAY-001', 'Payment Gateway Order Initialization', 'Phase 8', 'BLOCKED', 'No order created')
    record_test('PAY-002', 'Forged Payment Signature Rejection', 'Phase 8', 'BLOCKED', 'No order created')
    record_test('PAY-003', 'Unsigned Payment Webhook Rejection', 'Phase 8', 'BLOCKED', 'No order created')

# Save results
with open(r'scripts\audit_results_ecommerce.json', 'w', encoding='utf-8') as f:
    json.dump(results, f, indent=2)

print(f"\nE-COMMERCE AUDIT FINISHED: Total: {results['total']}, Passed: {results['passed']}, Failed: {results['failed']}, Blocked: {results['blocked']}")
