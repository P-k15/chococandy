# CHOCOCANDY — Admin Panel Simplification & Bulk Product Management Technical Report

**Project:** CHOCOCANDY Operations Console  
**Backend:** Django 5.2.19, Django REST Framework, PostgreSQL 18, openpyxl 3.1.5  
**Frontend:** React 19, TypeScript, React Router 7  
**Date:** November 2026  
**Status:** Approved & Verified

---

## 1. Executive Summary

To enable frictionless management of the CHOCOCANDY celebration and confectionery catalog, the administration panel has been rebuilt into an intuitive, multi-tab Operations Console (`/admin-overview`).

Key achievements:
1. **Simplified Navigation:** Replaced complex nested Django admin structures with an 8-tab single-page application console accessible to staff/admin users.
2. **Bulk Product Management:** Added official CSV and Excel (`.xlsx`) template downloads, mandatory pre-import preview validation with row-by-row error logging, and atomic database execution with duplicate SKU handling.
3. **Bulk Image Upload & Mapping:** Added multi-image upload matching files to existing products automatically by SKU or slug.
4. **End-to-End Operational Supervision:** Live product catalog CRUD, order status workflow transitions, category management, event inquiry resolution, and customer roster supervision.

---

## 2. Backend Admin API Architecture

### 2.1 Endpoint Specification

| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/overview/` | Returns operational KPIs, revenue, low stock counts, and recent orders | `IsStaffOrAdmin` |
| `GET` | `/api/admin/products/` | Filterable, paginated product list (`search`, `category`, `stock_status`, `is_active`) | `IsStaffOrAdmin` |
| `POST` | `/api/admin/products/` | Create individual product with automatic unique slug generation | `IsStaffOrAdmin` |
| `GET` | `/api/admin/products/<uuid:pk>/` | Retrieve full product specifications and image relationships | `IsStaffOrAdmin` |
| `PATCH` | `/api/admin/products/<uuid:pk>/` | Update product details, pricing, inventory, or primary image | `IsStaffOrAdmin` |
| `DELETE` | `/api/admin/products/<uuid:pk>/` | Soft delete product (`is_active=False`) preserving historical orders | `IsStaffOrAdmin` |
| `GET` | `/api/admin/products/template/` | Generate & download pre-formatted `.csv` or `.xlsx` product template | `IsStaffOrAdmin` |
| `POST` | `/api/admin/products/bulk-preview/`| Validate uploaded CSV/XLSX file without writing to DB | `IsStaffOrAdmin` |
| `POST` | `/api/admin/products/bulk-import/` | Atomically import or update products with `update_existing` toggle | `IsStaffOrAdmin` |
| `POST` | `/api/admin/products/bulk-images/` | Upload multiple images, matching to products by SKU or slug | `IsStaffOrAdmin` |
| `GET` | `/api/admin/categories/` | List all categories with product counts and active flags | `IsStaffOrAdmin` |
| `POST` | `/api/admin/categories/` | Create a new product category | `IsStaffOrAdmin` |
| `GET` | `/api/admin/orders/` | Filterable order roster with payment and dispatch status | `IsStaffOrAdmin` |
| `PATCH` | `/api/admin/orders/<uuid:pk>/status/`| Transition order status (`confirmed`, `processing`, `delivered`, etc.) | `IsStaffOrAdmin` |
| `GET` | `/api/admin/customers/` | Customer roster with order history and total lifetime spending | `IsStaffOrAdmin` |

### 2.2 Bulk Product Upload System Details

#### Template Generation (`openpyxl` & CSV)
Headers supported:
`Product Name`, `SKU`, `Category`, `Price`, `Original Price`, `Stock Quantity`, `Description`, `Short Description`, `Is Featured`, `Image URL`.
The endpoint automatically styles the `.xlsx` template with brand lavender headers (`#7A66C7`), bold white typography, center alignment, auto-fit column widths, and 3 realistic celebration product sample rows.

#### Pre-Import Validation (`bulk-preview`)
Before committing changes to the database:
- Validates that mandatory fields (`Product Name`, `Price`) are present.
- Verifies that prices are non-negative numeric decimals.
- Verifies stock quantities are non-negative integers.
- Identifies duplicate SKUs within the uploaded file.
- Checks against existing database SKUs:
  - If SKU already exists in database: flags as `Update SKU` (or error if update mode disabled).
  - If SKU is new: flags as `New SKU`.
- Returns row-by-row error logs with zero database mutations.

#### Atomic Import Execution (`bulk-import`)
- Executed inside a `transaction.atomic()` database block.
- If `update_existing=True`, updates existing product fields (price, stock, descriptions) without modifying the primary key or breaking historical order references.
- If category does not exist, automatically locates an active matching category or falls back safely to a default celebration category.
- Returns comprehensive metrics: `{ created_count, updated_count, skipped_count, errors }`.

#### Bulk Image Mapping (`bulk-images`)
- Accepts multiple image files in `multipart/form-data`.
- Strips file extensions and normalizes filename (e.g. `TRUF-001.jpg` &rarr; `TRUF-001`).
- Matches filename against product `sku__iexact` or `slug__iexact`.
- Saves file to storage and creates or updates `ProductImage` records, setting primary image flags appropriately.

---

## 3. Frontend Operations Console UI (`src/pages/AdminOverviewPage.tsx`)

### Tab Layout Overview
1. **Tab 1: Dashboard**
   - KPI metric cards: Total Products, Active Products, Low Stock Alerts, Total Revenue, Paid Orders, COD Orders, Active Customers.
   - Quick Action buttons: "Add Product", "Bulk Import", "Match Images".
   - Recent 5 Orders table with inline status transition select triggers.
2. **Tab 2: Products Catalog**
   - Live search input + Category dropdown + Stock status filter (`all`, `in`, `low`, `out`) + Active filter (`all`, `active`, `inactive`).
   - "New Product" modal with validation for name, SKU, price, stock, category, and images.
   - Table displaying thumbnail, title, slug, SKU, category badge, price, stock quantity, and soft-delete/deactivate button.
   - Pagination controls.
3. **Tab 3: Bulk Product Upload**
   - One-click template download triggers (CSV and Excel).
   - Drag & drop / file picker.
   - Interactive Pre-import Validation Table with color-coded status badges (`Valid`, `Invalid`, `Update SKU`, `New SKU`).
   - "Update existing products matching SKU" toggle checkbox.
   - "Confirm & Execute Import" button.
   - Post-import summary banner displaying created and updated counts.
4. **Tab 4: Bulk Image Upload**
   - Multi-image file picker with count indicator.
   - Upload & match action button.
   - Detailed mapping report showing which images were matched to which SKUs.
5. **Tab 5: Orders Supervision**
   - Filter by status dropdown.
   - Order history table showing customer email, items count, total amount, and instant status transition dropdown.
6. **Tab 6: Categories Management**
   - List of all catalog categories with product counts.
   - "Add New Category" form.
7. **Tab 7: Event Inquiries**
   - Customer celebration requests, dates, estimated guest counts, and status transition selector (`new`, `contacted`, `quoted`, `closed`).
8. **Tab 8: Customer Roster**
   - Searchable customer table with name, email, role, date joined, order count, and total lifetime spend.
