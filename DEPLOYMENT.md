# Satyam portable static release

Built 17 November 2026. This exact release can be uploaded to a domain root, a folder, or multiple nested folders without rebuilding or changing a domain/basePath setting.

## Upload

1. Extract `satyam-0.1.0-static-portable.zip` locally, or upload it and extract it on your hosting account.
2. Place its **contents** in the desired website directory. `index.html`, `_next/`, `images/`, `experience/`, `2bhk/`, `3bhk1/`, `3bhk2/`, `4bhk/`, `project-title/`, `tour-2bhk/`, `tour-3bhk2/`, and `tour-4bhk/` must be siblings. Preserve every filename and folder.
3. Open the destination URL with a trailing slash: `https://example.com/`, `https://example.com/folder/`, or `https://example.com/folder/folder/`.
4. Ensure your server serves `index.html` as a directory index and redirects directory URLs to include a trailing slash. Apache and nginx normally support this. No Node.js, Next.js process, database, or API service is needed on the server.
5. Test EXPERIENCE NOW → 3 BHK 1 → room tabs and Home. Direct visits and refreshes should work at `experience/` and `3bhk1/` under the chosen destination.

Serve the files over HTTP/HTTPS; double-clicking index.html is not a supported preview. No SPA fallback or rewrite to the home page is required. Use ordinary server 404 handling; do not internally serve this release's 404.html for arbitrary unknown nested URLs, because its relative asset base depends on the URL depth. Custom error handling can be configured separately for a known deployment path.

The ZIP contains deployable files directly, with no outer wrapper directory. The extracted `satyam-static/` deliverable is an identical copy. The original build output remains at `/Users/akashwork/Downloads/satyam-0.1.0/out/`.

## Build and preview again

From `/Users/akashwork/Downloads/satyam-0.1.0`:

```sh
npm ci
npm run build
npm run typecheck
npm start
```

Open `http://127.0.0.1:3000/`. Local preview uses Python 3; Python is not required on the hosting server. Run the complete `npm run build` command, which includes the portability step; a bare `next build` does not prepare portable page bases.

## Implementation and compatibility

- Next.js 16.4.6, React/React DOM 19.3.1, Framer Motion 14.7.1, TypeScript 5.9.3. Next.js was raised from 16.4.2 to 16.4.6 for a published security advisory; no other dependency changes or new application dependencies.
- `output: 'export'`, `trailingSlash: true`, and `images.unoptimized: true`. Images are bundled originals; no server image optimizer is needed. Fonts are bundled via Fontsource.
- `assetPrefix: '.'`, relative image/tour URLs, and a post-build per-page HTML base make runtime assets resolve within the uploaded release directory. No fixed basePath is used.
- Experience and 3 BHK 1 links use in-page navigation so browser fullscreen stays active through both transitions. Direct page visits and refreshes also work. Home links and other regular links follow their static relative URLs. The interactive React UI, fullscreen controls, and embedded Marzipano tour remain browser features. Fullscreen availability depends on the browser.
- No API routes, Server Actions, request-dependent cookies/headers, dynamic parameter routes, ISR, authentication, or runtime data services were found. Server Components render at build time.
- The tour retains all nine original panorama records and all 30 original hotspot links, with the foyer as its opening panorama. Three washroom panoramas are appended. Four washroom door links are added to the existing Kitchen, Bedroom 2, Bedroom 3, and Walk-in Wardrobe panoramas; each washroom has a return link to its corresponding existing room. The bottom menu keeps the existing room flow and adds only Common Washroom as the final item. The other two washrooms are reached from their room panoramas. The tour now has 12 panoramas and 37 hotspot links. Its bottom-left credit reuses the Kanakia Privaasa project’s The VR Company mark and wordmark, linked to `https://thevrcompany.in` in a new tab. The same linked credit sits at the welcome page’s bottom-right. The welcome page fits phone-landscape viewports without vertical scrolling and keeps the property logo, copy, and credit clear of each other. On phone landscape, the tour credit, scrollable room menu, and controls align on one centered row with side gaps; controls, arrows, pills, and pill text are reduced by 15%. Panorama link markers shrink from 70px to 58px and info markers from 50px to 44px on phones.
- Both tours allow zooming by mouse wheel, trackpad or pinch, from a 35° field of view up to 120°. The exporter's default limiter tied minimum zoom to a 1500px face size, which effectively locked the view near 90°.
- **3 BHK balconies** (23 November 2026): the export shipped tiles for two bedroom balconies but left them out of the tour, and every bedroom's balcony hotspot opened the living-room balcony. The renders show Bedroom 1 has its own balcony (`5-master-bedroom-balcony`) and Bedrooms 2 and 3 share one (`6-bedrooms-balcony`). Each bedroom now opens its own balcony, both balconies link back to their bedrooms, and the living-room balcony is labelled LIVING BALCONY. The 3 BHK tour now has 14 panoramas and 40 hotspot links.
- **4 BHK** has its own tour at `4bhk/`, served from `tour-4bhk/`: 16 panoramas at 3000px face size with 34 hotspot links, opening on Living Room (updated 23 November 2026 from the full 4 BHK export; the six earlier rooms were replaced by their higher-resolution renders). The tab bar lists 11 rooms; walk-in wardrobes and bedroom washrooms are reached through door hotspots. Two links missing from the export were added: Living Room → Bedroom 04 (the grey fluted door beside the dining sideboard) and Bedroom 04 → Bedroom 04 Balcony (its glass slider). Every room is reachable through hotspots. It reuses the 3 BHK 1 viewer theme and room-tab bar.
- **2 BHK** has its own tour at `2bhk/`, served from `tour-2bhk/` (added 3 December 2026): 9 panoramas at 1500px face size with 20 hotspot links, opening on the Foyer. The export had no link into the living-room balcony, so Living Room → Living Balcony was added on the glass slider. Washroom 2 is labelled Bedroom 2 Washroom because it opens off Bedroom 2. Every room is reachable through hotspots.
- **3 BHK 2** has its own tour at `3bhk2/`, served from `tour-3bhk2/`: 14 panoramas at 1500px face size with the export's 37 hotspot links, opening on the Foyer. Bedroom washrooms are reached through door hotspots. There is no unit plan image yet, so its floor plan button shows the typical floor plan.
- Future pages/assets should use release-root-relative URLs resolved by the page base. Reintroducing absolute `/images/...` URLs would need a new portability review.

## Code protection

This is a static release: the browser must download its HTML, images, and JavaScript, so the files cannot be locked against inspection or alteration. The production build already minifies and bundles JavaScript; extra obfuscation would only make casual reading harder, and would not stop changes by anyone with write access to the server. To protect the hosted copy, restrict server write access to the deployment account and serve the files read-only. A server-side application would be needed to keep code or protected logic off visitors’ devices.

## Validation

Production build and TypeScript checking passed. A real Chromium browser tested the same export at `/`, `/folder/`, and `/folder/folder/`: the welcome page and tour branding, hero image and entrance motion, home → experience → tour → home, direct page reload, foyer as the opening scene and first room tab, all original room selections and iframe synchronization, the new room-to-washroom hotspot routes and washroom return route, linked branding and its new-tab behavior, hide/show controls, portrait and landscape phone layouts, and the welcome page at 844×390 and 568×320 with no vertical scrolling or element overlap. Tour checks cover the centered compact footer row, side gaps, 15% control/menu sizing, and reduced panorama markers. No JavaScript errors, missing requested assets, or asset requests escaping the chosen hosting directory. An independent source and URL-resolution review passed. The final validation report includes file hashes for release traceability; the supplied project did not contain a Git repository.
