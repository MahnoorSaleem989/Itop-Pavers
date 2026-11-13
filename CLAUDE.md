# CLAUDE.md – iTOP Pavers website

Context for Claude Code. Read README.md for structure and the build command.

## Workflow
- Multi-page static site. Edit `src/site_data.py` (facts/copy), `src/build.py` (page templates, JSON-LD, sitemap, robots, llms.txt, vercel.json), `src/styles.css`, `src/app.js`; then run `python3 src/build.py`. Never edit `dist/`.
- Facts and copy live ONLY in `src/site_data.py`; the visible text and the schema are both generated from it.
- `app.js` enhances static HTML; every module must check its markup exists. Meaningful text must be in the HTML (no JS-only content).
- Preview: `cd dist && python3 -m http.server 8000`.
- After visual changes, check desktop (1440–1600 px wide, including a short 780 px tall viewport) and mobile (360/390 px). Make sure there's no horizontal scroll: `document.documentElement.scrollWidth === innerWidth`.
- SEO docs: `docs/seo/` (plan, redirects, schema, keyword map, off-site checklist, client questions).

## Decisions already made with the client (don't revert without asking)
- **Name and logo:** "iTOP Pavers". The logo is re-traced from the official file `assets/logo/source/itoppavers-logo-dark-bg.png` (old site) with `assets/logo/trace_logo_v2.py`; the logo artwork uses its exact orange **#FB5D00** (site accents stay #EA680F). On dark backgrounds: orange mark, white wordmark.
- **Colours (changed 2026-11-13, client request: "no black at all"):** orange `#EA680F` accent, deep **navy** for every dark surface (main dark bg ~`#0c1527`/`#0f1b30` (deepened 2026-11-13 at client request), ink/text on light `#14213a` family), cool slate greys for muted text on navy, warm sand/cream `#f4efe7` + white for light sections. Never reintroduce black/charcoal (`#131313`, `#0b0b0b`, `rgba(0,0,0,…)` shadows → navy-tinted). Primary buttons: navy text on orange. The 3D dusk sky/fog/roofs are navy/slate too; regenerate posters after scene changes.
- **Fonts (refined 2026-11-13, user request "improve the fonts"):** **Poppins** for headings (600, gentle negative tracking), buttons, nav and labels, to match itoppavers.com; **Inter** (self-hosted variable, `assets/fonts/inter-var.woff2`) for body and supporting text at 16 px. Already tried and rejected as display faces: Archivo Expanded, Unbounded, Inter Tight.
- **Look:** sleek and professional, not childish. The 3D studio uses an architectural-render look: muted realistic grass, ornamental grasses, slatted fence, soft warm light and sprite flames. Avoid saturated cartoon colours, cone shapes and ball shrubs.
- **Home hero (changed 2026-11-13, client request):** the hero is now a **photo field** (`.phx`): the 12 real job photos from `PROJ`, cut to a 2:1 paver shape and laid in running bond on a plane tilted in perspective (like looking across a patio); each course drifts slowly and the tiles "lay" in on load; big headline + 4-item stat row on the left. Copy in `HERO` (site_data). The client still likes the 3D yard but wanted it lower down: it is now the section `#yard3d` right after Services (copy in `STUDIO`), with the scroll tour; Three.js loads when the visitor gets near it and the build-up intro starts when it scrolls into view. The notes below about the 3D scene still apply to that section.
- **Hero (changed again 2026-11-12, client request):** the explorable 3D dusk backyard is BACK ("Crafting unique outdoor spaces."): full-bleed canvas `#heroCanvas` with numbered pins, an "Explore the yard" panel (4 features listed in the HTML from `HERO_SPOTS` in site_data, Dusk/Day toggle, fly-to detail) and a still poster (`assets/brand/hero3d-poster*.webp`, regenerate if the scene changes) shown until the first frame draws. Three.js loads right after page load for this scene. The photo showcase + background video hero it replaced is retired (code is guarded and inert). Don't remove the 3D hero without asking. **Scroll tour (2026-11-13, "wow factor" request):** once the 3D draws, the hero pins (`.tour-on`, ~640vh) and scrolling flies the camera through the 4 spots then a closing CTA chapter (captions from `HERO_SPOTS` + `TOUR_END`); dusk is a deep blue hour and the lights switch on in sequence during the intro. Reduced motion / no WebGL get the normal static hero. **Bright studio hero (2026-11-13, "match itop-pools wow"):** scene defaults to **Day** (lush lawn, clear sky) with Day / Sunset / Night buttons; big headline (up to 86px), a 4-item stat row (`.h3d-stats`), and "Live 3D" + camera chips (Aerial / Patio / Pool deck, `#camChips`) top-right on desktop. Posters show the Day scene. Avoid "AI-looking" touches: glowing pill labels, grid backdrops, button glows. No icon-card trust row and no brick "paver edge" strip under the hero (removed 2026-11-12 as AI-looking); the hero stats carry those points and the hero meets the next section on a straight line.
- **Paver picker + patterns (changed 2026-11-13, client: "pattern like Tremron and Belgard, paver choice as well"):** the picker is laid out like a manufacturer product page: collection, a specs strip (sizes, surface, number of patterns), labelled colour swatches, **installation pattern** tiles and border. The default stage view is the chosen pattern drawn **to scale** on a canvas (`paveRects`/`paveDraw` in app.js) in colours sampled from the Tremron product photo, with a soldier-course border; 3D sample and close-up remain. Sizes, surface and pattern names per collection are Tremron's published facts (in `COLLS`); we only draw patterns whose geometry follows from the sizes (others are listed as "Also from Tremron"). Service and styles pages show "Patterns for each collection" with the same renderer. Do not show Belgard products (not confirmed that iTOP installs them).
- **"Glitter" navy (2026-11-13, client request):** dark sections get a `.glit` layer (fine sparkle specks + soft blue sheen, opacity-only twinkle, still for reduced motion), added by app.js to dark `main>section` and `footer`.
- **Paver styles (changed 2026-11-12):** the 3D before/after studio was replaced by a selector of real Tremron collections and colour blends (product photos from the old site, credited "Photo: Tremron"). The exploded 3D build-up section stays.
- **Design standard:** the user's pools site https://itop-pools.vercel.app/ is the quality bar (not to be copied): calm mid-size headings, sentence-case labels, 10px-radius buttons, crisp white/near-white sections alternating with dark, hairline cards, a useful tool in each section (paver finder, 3D styles, timeline, gallery strip, +FAQ, photo CTA).
- **Photos:** only real iTOP job photos (from the old site's uploads and Instagram feed) are shown as iTOP work, in `assets/photos/`. Never use the old site's stock/AI images or present Tremron's photos as iTOP jobs. Services without real photos (fiberglass pools, outdoor kitchens, pergolas) use old-site media captioned "Example design" until the client sends real ones.

## Content rules
- Don't invent reviews, ratings, locations, prices, financing or warranty claims. The known facts:
  - Google reviews exist, but never show the review count anywhere (user request 2026-11-12); link to the Google reviews instead
  - licence CBC 1264958
  - 10+ years
  - phone (904) 525-9191
  - info@itoppavers.com
  - office: 6510 Columbia Park Dr, Suite 206, Jacksonville, FL 32258
  - Instagram @itoppavers (https://www.instagram.com/itoppavers/), Facebook https://www.facebook.com/itoppavers/ (confirmed by the user 2026-11-12)
- Project photos and the reviews widget are placeholders until the client supplies them.
- Leads must not be lost. The live form should post to GoHighLevel.

## Three.js gotchas (r128, UMD build)
- No OrbitControls. Use the custom `Orbit()` helper.
- Colour management is manual. Convert sRGB hex values to linear (`linScene()` or `.convertSRGBToLinear()`).
- Clipping planes are world-space. Keep paver fields' parent groups at the origin, or update the plane constants.
- A PMREM environment map rendered black in headless/SwiftShader testing, so the scenes use hemisphere + directional lights instead.
