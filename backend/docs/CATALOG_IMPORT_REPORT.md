# Cocodly Catalog Import Report (Phase 9)

**Target Database:** PostgreSQL 18.6 (`cocodly_db`)  
**Management Command:** `python manage.py import_catalog`  
**Implementation:** [`backend/apps/products/management/commands/import_catalog.py`](../apps/products/management/commands/import_catalog.py) & [`backend/apps/products/services/catalog_importer.py`](../apps/products/services/catalog_importer.py)

---

## 1. Source Audit Summary

Source arrays inspected cleanly from frontend modules prior to import:
- [`src/data/categories.ts`](../../src/data/categories.ts): `36` categories (`id` `12` through `56`), `36` unique slugified names (`max length 30`), `14` with captured `imagePath` + `originalImageUrl`, `22` with `null` thumbnails, `0` missing image files on disk.
- [`src/data/products.ts`](../../src/data/products.ts): `168` products (`166` in-stock with numeric external IDs, `2` out-of-stock with `id: null` and `stock: 0`), `0` orphan category IDs, `169` total images (`167` single-image products + `1` two-image product), `0` missing image files under `public/`, `0` blank SKUs, `1` product (`lavender-scented-tea-light-candles-pack-of-10`) with detailed metadata (`shortDescription`, `deliveryEstimate`, `5` captured `descriptionBullets`).
- [`src/data/stores.ts`](../../src/data/stores.ts): `2` stores (`id: 3` `CHITRADURGA` with pincodes `577501` and `577502`; `id: 7` `Davangere` with `[]`).

---

## 2. Import Execution & Idempotency Results

### First Run (`python manage.py import_catalog` against `cocodly_db`)
```
Categories     discovered=36 created=36 updated=0 skipped=0 rejected=0
Stores         discovered=2 created=2 updated=0 skipped=0 rejected=0
Pincodes       discovered=2 created=2 updated=0 skipped=0 rejected=0
Products       discovered=168 created=168 updated=0 skipped=0 rejected=0
Images         discovered=169 created=169 updated=0 skipped=0 rejected=0
Specifications discovered=5 created=5 updated=0 skipped=0 rejected=0
```

### Second Run (Idempotency Check)
```
Categories     discovered=36 created=0 updated=0 skipped=36 rejected=0
Stores         discovered=2 created=0 updated=0 skipped=2 rejected=0
Pincodes       discovered=2 created=0 updated=0 skipped=2 rejected=0
Products       discovered=168 created=0 updated=0 skipped=168 rejected=0
Images         discovered=169 created=0 updated=0 skipped=169 rejected=0
Specifications discovered=5 created=0 updated=0 skipped=5 rejected=0
```

---

## 3. Data Fidelity & Preservation Rules Applied

- **Preserved Primary / External Identifiers:**
  - `Category.id` preserved verbatim (`12–56`), allowing `?category_id=12` filters to match frontend catalog IDs seamlessly.
  - `Store.id` preserved verbatim (`3` for `CHITRADURGA`, `7` for `Davangere`).
  - `Product.external_id` preserved for all `166` products with numeric IDs and remained `NULL` for the `2` out-of-stock items whose original HTML cards omitted IDs.
  - PostgreSQL serial sequences (`categories_category_id_seq`, `stores_store_id_seq`) automatically reset after import via `connection.ops.sequence_reset_sql(...)` so future inserts never collide.
- **No Fabricated Values:**
  - `22` categories without captured thumbnails keep `image_url = NULL`.
  - `167` products without SKUs or captured descriptions keep `sku = NULL`, `short_description = NULL`, `description = NULL`, `delivery_estimate = NULL`, and `0` specifications.
  - `165` in-stock products without disclosed stock counts keep `stock_quantity = NULL`; the `2` out-of-stock items preserve `stock_quantity = 0, is_available = False`; `lavender-scented-tea-light-candles-pack-of-10` preserves `stock_quantity = 5, sku = '1168'`.
  - `Davangere` (`id=7`) keeps `0` serviceable pincodes (`[]`).
- **Safe Error & Duplicate Handling:**
  - Each record executes inside an isolated atomic savepoint (`transaction.atomic()`): malformed entries, invalid category references, negative prices/stock, invalid ratings, invalid pincodes, and duplicate ID/slug/SKU conflicts increment `rejected`, record actionable error messages, and never corrupt valid records.
  - Existing non-source records or operator-enriched `Store`/`Category` fields not provided in source arrays are left untouched.
