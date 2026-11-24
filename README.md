# urbania-realty

## Static build (no Node server)

    npm install
    npm run build:static

Writes the whole site to `out/` (`out/index.html`, one `route/index.html` per page, `_next/`, and `public/` assets). Copy `out/` to the **root** of a domain or subdomain on Apache, Nginx, cPanel, Netlify, S3 or Vercel (static). Test locally with `npx serve out`; opening `index.html` by double-click (file://) does not work.

- `npm run build` is unchanged (normal Next.js build for Vercel, with security headers).
- Asset paths are root-absolute (`/images/...`), so a sub-folder deploy (`example.com/tour/`) needs a `basePath` and a path prefix in `src/data/project.json`. Not done.
- Static hosts ignore `headers()`. Set `X-Content-Type-Options: nosniff` on the host; do not send `X-Frame-Options: DENY` on `/brochure/flipbook/` (the brochure page frames it).
- Nothing in the app uses API routes, server actions or SSR; images are served unoptimized (they are already webp).
