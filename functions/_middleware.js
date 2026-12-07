/**
 * Cloudflare Pages middleware for temporary CHOCOCANDY maintenance mode.
 *
 * Allows compiled static assets (JS/CSS/fonts/favicons/manifest) to be served
 * with HTTP 200 OK while returning HTTP 503 Service Unavailable with the built
 * React maintenance SPA HTML for all page navigation routes (`/`, `/products`,
 * `/cart`, `/checkout`, `/account`, etc.).
 *
 * To restore normal storefront traffic later:
 * 1. Set `MAINTENANCE_MODE = false` in `src/config/maintenance.ts`.
 * 2. Delete or disable this `functions/_middleware.js` file.
 */
const STATIC_ASSET_PREFIXES = [
  '/assets/',
  '/favicon',
  '/android-chrome',
  '/apple-touch-icon',
  '/site.webmanifest',
];

const STATIC_FILE_EXT_RE =
  /\.(?:css|js|mjs|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|eot|webmanifest|json|txt|xml|map)$/i;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const { pathname } = url;

  if (
    STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    STATIC_FILE_EXT_RE.test(pathname)
  ) {
    return context.next();
  }

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Robots-Tag': 'noindex, nofollow',
  });

  if (context.env && context.env.ASSETS) {
    // Request `/` from ASSETS rather than `/index.html` to avoid Pretty URLs 308 redirects.
    const shellResponse = await context.env.ASSETS.fetch(new URL('/', url.origin));
    if (shellResponse.ok) {
      return new Response(shellResponse.body, {
        status: 503,
        statusText: 'Service Unavailable',
        headers,
      });
    }
  }

  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>We'll Be Back Soon! | CHOCOCANDY</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#1a032f,#3e0e6d,#6b1bb5);color:#fff;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px;"><main style="max-width:560px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.24);border-radius:24px;padding:40px 28px;"><h1 style="margin:0 0 12px;">CHOCOCANDY</h1><h2 style="margin:0 0 16px;">We'll Be Back Soon!</h2><p style="line-height:1.6;">We're making a few improvements to bring you a better shopping experience. CHOCOCANDY is temporarily unavailable while we work behind the scenes.</p><p style="color:#ffd1dc;">Thank you for your patience and understanding.</p><footer style="margin-top:24px;font-size:0.875rem;opacity:0.8;">&copy; 2026 CHOCOCANDY. All rights reserved.</footer></main></body></html>`,
    {
      status: 503,
      statusText: 'Service Unavailable',
      headers,
    },
  );
}
