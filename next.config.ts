import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';
// `npm run build:static` writes a server-free site to out/; the default build is unchanged (Vercel).
const isStatic = process.env.npm_lifecycle_event === 'build:static' || process.env.STATIC_EXPORT === '1';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
  ...(isStatic
    ? { output: 'export' as const, trailingSlash: true, images: { unoptimized: true } } // folder/index.html per route: works on any static host without rewrites; no image optimizer
    : { images: { formats: ['image/webp' as const] } }),
  // headers() has no effect in a static export: set them on the host instead (see README)
  ...(isStatic ? {} : { async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }, {
      // the brochure flipbook is framed by /brochure; a later matching entry overrides the same header keys above
      source: '/brochure/flipbook/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      ],
    }];
  } }),
};
export default nextConfig;
