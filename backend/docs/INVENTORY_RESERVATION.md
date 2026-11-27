# Cocodly Inventory Reservation & Concurrency Policy

## 1. Finite Inventory Tracking Model ([`InventoryReservation`](../apps/orders/models.py))

Every finite-stock checkout line item (`Product.stock_quantity is not None`) is tracked via an explicit [`InventoryReservation`](../apps/orders/models.py) row anchored to `(order, product)` with a partial `UniqueConstraint` (`unique_reservation_per_order_product`) and positive quantity check (`inv_res_qty_gt_zero`).

### Reservation States (`ReservationStatus`)
| Status | Trigger | Stock Effect |
| :--- | :--- | :--- |
| `reserved` | Pending `razorpay` order created (`POST /api/orders/`) | Atomically decrements `Product.stock_quantity` via `F('stock_quantity') - qty` with `stock_quantity__gte=qty` |
| `confirmed` | Immediate on `cod` order creation, or on `razorpay` payment capture (`/payment/verify/` or `payment.captured`) | Retains decremented quantity as completed sale (zero double decrement) |
| `released` | Customer cancel, admin cancel, admin fail, or `payment_expires_at` expiry | Atomically restores `F('stock_quantity') + reserved_quantity` at most once per order |

---

## 2. Concurrency & Deadlock Prevention ([`apps/orders/services/checkout.py`](../apps/orders/services/checkout.py))

1. **Deterministic Locking Order:** Inside [`_evaluate_checkout_cart_items`](../apps/orders/services/checkout.py), all `Product` rows involved in an order are locked using `Product.objects.select_for_update(of=('self',)).filter(id__in=sorted_product_ids).order_by('id')`.
   - Acquiring locks in ascending UUID order prevents lock-inversion deadlocks when concurrent customers order overlapping products in opposite cart sequences.
2. **Non-Negative Guarded Update:** [`reserve_inventory_for_order`](../apps/orders/services/checkout.py) decrements stock using `Product.objects.filter(id=product.id, stock_quantity__gte=qty).update(stock_quantity=F('stock_quantity') - qty)`, backed by PostgreSQL constraint `product_stock_non_negative` (`stock_quantity >= 0`). Insufficient stock rolls back the entire `transaction.atomic()` order creation cleanly.
3. **Single-Release Idempotency:** [`release_order_inventory_reservations`](../apps/orders/services/checkout.py) locks active rows (`status__in=['reserved', 'confirmed']`) in deterministic `product_id` order and transitions them atomically to `released` with `released_at` and `release_reason`. Repeated cancel/expiry calls find zero active rows and perform zero double-restorations.

---

## 3. Handling `stock_quantity = NULL` Catalog Products

- `165` of `168` imported catalog items scraped from the original storefront omit discrete inventory counts (`stock_quantity = NULL`).
- **Policy:** Never fabricate finite counts for `NULL` products. Checkout enforces `Product.is_active=True`, `Category.is_active=True`, `Product.is_available=True`, and a configurable ceiling **`MAX_UNTRACKED_STOCK_ORDER_QTY`** (default `50` in `config/settings/base.py` and `.env.example`, enforced in [`validate_product_for_cart`](../apps/cart/services.py)).
- Orders containing `NULL`-stock products do not create `InventoryReservation` rows and keep `Product.stock_quantity` untouched as `NULL`.

---

## 4. Pending Razorpay Expiry & Operational Execution

- Creating a `razorpay` order sets `Order.payment_expires_at = now + ORDER_PAYMENT_EXPIRY_MINUTES` (`15` minutes default) and stamps `expires_at` on `InventoryReservation(status='reserved')`.
- **Two complementary release paths prevent abandoned pending checkouts from locking finite stock:**
  1. **Lazy Enforcement:** Calling `POST /api/orders/<id>/payment/create/` past `payment_expires_at` atomically expires the order (`OrderStatus.FAILED`, `PaymentStatus.FAILED`), releases its reservations, and rejects payment creation (`400`).
  2. **Scheduled Sweep Command (Zero Extra Scheduler Dependency):** [`manage.py release_expired_orders`](../apps/orders/management/commands/release_expired_orders.py) executes `release_expired_pending_orders()`, using PostgreSQL `SELECT ... FOR UPDATE SKIP LOCKED` per expired order row so concurrent cron workers never conflict or double-release.
- **Production Operations Note:** Configure an OS cron / Windows Task Scheduler / Kubernetes CronJob to run every 1–5 minutes:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe manage.py release_expired_orders --limit=200
  ```
- **Late Capture After Expiry:** If Razorpay captures payment *after* an expired order's reservation was already released, [`confirm_order_inventory_reservations`](../apps/orders/services/checkout.py) returns `False` instead of creating negative stock. The verified payment is still recorded (`Payment.status = PAID`, `Order.payment_status = PAID`), `Order.order_status` stays unconfirmed, and `Order.requires_manual_review = True` is flagged for fulfillment/refund resolution.
