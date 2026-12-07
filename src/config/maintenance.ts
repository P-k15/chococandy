/**
 * Temporary storefront maintenance mode switch.
 *
 * To restore the full CHOCOCANDY storefront later:
 * 1. Change `MAINTENANCE_MODE` below from `true` to `false`.
 * 2. Remove or disable `functions/_middleware.js` so Cloudflare Pages
 *    returns HTTP 200 instead of HTTP 503 for page routes.
 */
export const MAINTENANCE_MODE = true;
