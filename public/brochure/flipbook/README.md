# 60 Perry Cross flipbook

Open `index.html` in a browser to preview the brochure locally. Keep the files and the `pages` folder together when moving or hosting it.

Serve this folder from your site and embed it anywhere you can place an iframe:

```html
<iframe
  src="/60-perry-cross/index.html"
  title="60 Perry Cross brochure"
  loading="lazy"
  style="display:block;width:100%;height:min(900px,95svh);border:0"
></iframe>
```

Add `?background=transparent` to the iframe URL to let the host experience show through around the book. The two arrows and page count remain visible. The viewer sizes to the iframe, so give it an explicit height.

The viewer opens on the front cover. Wider spaces show facing pages, with standalone front and back covers. The unpaired final interior page faces a blank inside back cover. Narrow or short spaces show one page at a time, with the left binding held in place.

Click or tap the empty margin on the right to advance and on the left to go back. You can also pull an outer edge, swipe sideways, use the on-screen arrows, or press the left and right arrow keys while the reader has focus. Click or tap the paper for 2× zoom. Move the mouse or drag on touch to pan, then click or tap again to return. Escape also returns to the overview.

The package includes all 27 original pages as WebP images rendered from the supplied PDF. The browser can choose a 1080 × 1920 overview image or a 2160 × 3840 detail image. The reader exposes the displayed pages' extracted text to assistive technology, respects reduced motion, and has no external runtime dependencies.
