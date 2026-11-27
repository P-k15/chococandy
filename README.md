# CHOCOCANDY Storefront

React + Vite + TypeScript recreation of the party-essentials and event-decoration storefront, branded as **CHOCOCANDY**.

## Tech Stack

- **Framework:** React 19 + TypeScript + Vite 6
- **Routing:** React Router (`react-router-dom`) supporting both canonical SPA paths and legacy `/customer/*.php` / `/splash.php` aliases
- **Icons & Fonts:** Font Awesome Free (`@fortawesome/fontawesome-free`) and Poppins (`@fontsource/poppins`)
- **State Persistence:** Framework-independent `localStorage`-backed mock services wrapped in React Context providers (`AuthContext`, `CartContext`, `StoreContext`, `WishlistContext`)

## Scripts

### Frontend (`decornxt-recreation/`)

```bash
npm run dev        # Start Vite development server on http://localhost:5173
npm run typecheck  # Run TypeScript check (tsc -b)
npm run build      # Typecheck and build production bundle to dist/
npm run preview    # Preview production build
```

### Backend (`decornxt-recreation/backend/`)

Run in a separate terminal alongside or independently of the Vite frontend (see `backend/README.md` for PostgreSQL & `.env` setup):

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python manage.py check
python manage.py runserver 127.0.0.1:8000
```

API foundation endpoints verified at `http://127.0.0.1:8000/api/` and `http://127.0.0.1:8000/api/health/`.

## Key Routes

- `/` (`/customer/index.php`) — Homepage
- `/products` (`/customer/products.php`) — Searchable 168-item catalog & 36 categories
- `/products/:slug` (`/customer/product_detail.php?slug=...`) — Product details & zoomable gallery
- `/cart` (`/customer/cart.php`) — Shopping cart & Order Summary
- `/events` (`/customer/events/index.php`) — Protected event decoration inquiry view
- `/checkout` (`/customer/checkout.php`) — Protected checkout preview
- `/select-store` (`/customer/select_store.php`) — Delivery store & pincode selection
- `/login`, `/register`, `/forgot-password` — Authentication pages
- `/splash` (`/splash.php`) — Welcome splash video screen redirecting to store selection

## Provenance & Technical Notes

- Media files under `public/assets/` (`186` verified items), product records (`168`), categories (`36`), and store options were originally captured from `https://decornxt.com/customer/index.php` for reconstruction fidelity.
- Existing `originalUrl` fields, legacy `.php` routes, product slugs, asset filenames, and `localStorage` keys (`decornxt_*_v1`) are preserved deliberately for data compatibility and state continuity.
