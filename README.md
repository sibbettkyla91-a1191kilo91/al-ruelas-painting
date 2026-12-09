# Al's Painting

Website for **Al Ruelas Painting**: residential interior and exterior painting in **Albany, Lebanon, and Corvallis, Oregon**.

Built with TanStack Start, React, and Tailwind CSS. Deployed on Netlify from this repo.

## Fill in your details

Open [`src/lib/site.ts`](src/lib/site.ts) and add:

- Phone number (turns on the "Call" buttons in the header, hero, phone bar, and estimator)
- Email
- Street address / ZIP
- Hours
- License number (if you want it on the site)
- Service-area blurbs for Albany, Lebanon, and Corvallis (`serviceArea.towns`)
- Where estimate requests go: Netlify Forms by default (see **Receiving estimate requests** below)

Until those are filled in, the site hides empty contact fields instead of showing fake information.

Replace the photos in `public/images/` with pictures of real jobs. Keep the same file names, or update the paths in `src/lib/site.ts`.

**Before & after photos:** put both photos in `public/images/` and add an entry to `beforeAfter` in `src/lib/site.ts`. A drag-to-compare slider appears on the Our Work page as soon as there is at least one pair.

## Editing paint prices

Every price on the **Paint & Finishes** page and in the estimator lives in one file:

**[`src/lib/paint-prices.ts`](src/lib/paint-prices.ts)**

1. Open the file. Each number has a comment saying what it is.
2. Change the numbers. Write plain numbers (`1250`, not `"$1,250"`). Don't change the `id` values.
3. Update `PRICES_LAST_UPDATED` at the top.
4. To add a paint or a kind of work, copy an existing entry in `paintProducts` or `projectTypes`, give it a new unique `id`, and adjust it. `usableFor` says which surfaces a paint goes on; `onlyFor` limits it to specific kinds of work (e.g. ceiling paint → ceilings only).
5. Once all prices are confirmed, set `PRICES_ARE_PLACEHOLDERS = false`. That removes the "Sample pricing" notice from the page.
6. Run `npm test` and `npm run typecheck` to check nothing broke, then commit and push (see Deploy below).

| What | Where in the file |
| --- | --- |
| Labor rate per sq ft / linear ft / item | `projectTypes[].laborPerUnit` |
| How far a gallon goes | `projectTypes[].coveragePerGallon` |
| Price per gallon of each paint | `paintProducts[].pricePerGallon` |
| Which paints fit which work | `paintProducts[].usableFor` / `onlyFor`, `projectTypes[].group` |
| Sheen upcharge per gallon | `sheens[].pricePerGallonAdjust` |
| Extra labor for glossy sheens | `sheens[].laborMultiplier` (1 = none, 1.15 = +15%) |
| Primer, repairs, pressure washing, lead-safe | `addOns[].amount` (`percent` = % of labor; `flat` = dollars) |
| Albany / Lebanon / Corvallis differences | `locations[].multiplier` and `locations[].tripFee` |
| Minimum job, one-coat discount, range width | `estimateSettings` |

**Placeholder numbers:** every dollar amount, rate, coverage figure, multiplier, and the minimum job charge in `paint-prices.ts` is a realistic placeholder for the mid-Willamette Valley. None of them are Al's confirmed prices yet. They're all marked `// PLACEHOLDER`.

**Location pricing:** right now Albany, Lebanon, and Corvallis are priced the same (multiplier `1`, trip fee `0`), so the page says the estimate applies to all three towns. If you set a different multiplier or trip fee for any town, the page switches automatically and shows the adjustment in the estimate breakdown.

### How the estimate is calculated

For each room or surface the customer adds:

- **Quantity:** walls = 2 × (length + width) × ceiling height; ceilings = length × width. Siding and trim are entered in sq ft / linear ft, doors and cabinets as a count.
- **Labor** = quantity × labor rate × sheen labor multiplier (× one-coat factor if one coat).
- **Paint** = gallons (rounded up, at least 1) × (price per gallon + sheen upcharge).

The job total = all areas + extras (percent extras apply to labor), × town multiplier, + trip fee, raised to the minimum job if smaller. Customers see a range (±15% by default, rounded to $25). The **Request a firm quote** button carries the estimate summary into the contact form's notes.

**What's on the menu now.** Inside: walls, ceilings, trim & baseboards, interior doors, stair railings, cabinets. Outside: siding, exterior trim/fascia/soffits, front & exterior doors, garage doors, shutters, decks, fences, brick/stucco/foundations, porch/patio/garage floors. There are 20 paints, from flat ceiling paint to stains, masonry coatings, and floor epoxy.

The math lives in [`src/lib/paint-estimate.ts`](src/lib/paint-estimate.ts). You shouldn't need to touch it to change prices.

## Customer photos

Customers can attach up to 6 photos in the estimator (step 4) or on the contact form. Photos added in the estimator carry over to the contact form automatically.

- Photos are **shrunk in the customer's browser** (longest side 1600 px, JPEG) before sending. A 5 MB phone photo usually becomes 150–400 KB. iPhone HEIC photos are converted too.
- Until the request is sent, they live only in that browser tab (session storage). They are never stored on the website.
- The server re-checks every photo (type, count, size) before accepting the request.
- **Delivery:** photos are sent with the request to Netlify Forms as file fields `photo-1` … `photo-6` (see below).
- Limits are at the top of [`src/lib/photos.ts`](src/lib/photos.ts) (`PHOTO_LIMITS`). Keep `maxTotalBytes` around 4 MB: Netlify rejects requests over about 6 MB.

## Receiving estimate requests (Netlify Forms)

Quote requests and their photos go to **Netlify Forms**, under the form name `estimate-request`.

**How it's wired:** the pages are rendered on the server, so Netlify can't see the real form when it scans a deploy. [`public/__forms.html`](public/__forms.html) is a hidden copy that declares every field. The quote form posts to `/__forms.html` with the fields and photos ([`src/lib/netlify-form.ts`](src/lib/netlify-form.ts)). Netlify keeps only fields declared in that file. `npm test` fails if the two ever stop matching.

**One-time setup in the Netlify dashboard:**

1. Push these changes so Netlify deploys them.
2. Open the site in Netlify → **Forms**. If you see **Enable form detection**, click it, then go to **Deploys → Trigger deploy → Deploy site** (forms are only picked up during a deploy).
3. After that deploy, **Forms** should list **estimate-request**.
4. To get each request by email: **Site configuration → Notifications → Emails and webhooks → Form submission notifications → Add notification → Email notification**. Pick the `estimate-request` form and enter Al's email.
5. Test it: open the live site, add a photo in the estimator, click **Request a firm quote**, and send. The request and photos appear under **Forms → estimate-request**.

**Good to know:**

- Netlify plans limit form submissions and file-upload storage per month. Check **Forms** and your plan's usage page. Photos are shrunk to ~150–400 KB each to stretch that allowance.
- Netlify filters spam automatically. The form also has a hidden spam-trap field (`bot-field`) that only bots fill in.
- In local dev (`npm run dev`), Netlify Forms isn't available. The form checks the request through `/api/estimate` and shows "Local preview: … not sent" instead.
- To use Formspree / Getform instead, set `netlifyForms: false` and `estimateEndpoint` in `src/lib/site.ts`. The server then forwards requests (photos as multipart file fields) to that endpoint. Pick a plan that accepts file uploads.

## File layout

```
src/
  lib/
    site.ts              Business details, services, gallery, before/after pairs
    paint-prices.ts      ← ALL estimator prices (edit this one)
    paint-estimate.ts    Estimate math + input validation (no React; tested)
    estimate.ts          Validation for the contact / estimate-request form
    photos.ts            Photo limits, checks, and forwarding (no React; tested)
    netlify-form.ts      Builds the Netlify Forms submission (no React; tested)
    photo-store.ts       Keeps attached photos while the customer moves between pages
  components/
    paint-estimator.tsx  Interactive estimator (areas, coats, extras, live summary)
    photo-picker.tsx     "Add photos" box: shrinks photos and shows thumbnails
    before-after.tsx     Drag-to-compare photo slider
    mobile-cta-bar.tsx   Call / free-estimate bar pinned to the bottom on phones
    site-header.tsx, site-footer.tsx, site-layout.tsx, gallery.tsx, ...
  routes/
    index.tsx            Home
    paint-and-finishes.tsx  Paint & Finishes page (price list + estimator)
    contact.tsx          Estimate request (accepts ?estimate= from the estimator)
    services/, work.tsx, about.tsx, privacy.tsx, api/estimate.ts
tests/
  paint-estimate.test.ts Tests for estimate math, validation, and price lookups
  photos.test.ts         Tests for photo limits, file checks, and server-side validation
  netlify-form.test.ts   Checks public/__forms.html matches what the quote form sends
```

`src/routeTree.gen.ts` is generated automatically by `npm run dev` / `npm run build`. Don't edit it by hand.

## Local preview

```bash
npm install
npm run dev
```

Then open http://localhost:3000. To check the production build:

```bash
npm run build
npm run preview
```

To try the site on your phone, run `npm run dev` and open `http://<your-computer's-IP>:3000` on a phone connected to the same Wi-Fi.

## Tests

```bash
npm test          # estimator math, price-list checks, and photo rules
npm run typecheck # TypeScript check for the whole site
```

Tests use Node's built-in test runner. There are no extra packages to install. They need **Node 22.18 or newer** (Node runs the `.ts` test files directly).

The tests read the live price list, so they keep passing when you change prices. They fail if a price is missing, zero, or negative, if an `id` is duplicated, or if the math breaks.

## Pages

| Path | Page |
| --- | --- |
| `/` | Home |
| `/services` | Services overview |
| `/services/interior-painting` | Interior |
| `/services/exterior-painting` | Exterior |
| `/services/prep-and-repair` | Prep & repair |
| `/services/trim-and-color` | Trim, doors & color |
| `/paint-and-finishes` | Paint & Finishes: prices + estimator |
| `/work` | Project gallery (+ before/after when added) |
| `/about` | About |
| `/contact` | Estimate request |
| `/privacy` | Privacy |

Estimate requests go to Netlify Forms (`/__forms.html`, form `estimate-request`). With `netlifyForms: false`, they POST to `/api/estimate` instead, which forwards to `estimateEndpoint` if set.

## Deploy

Netlify builds this repo automatically on every push to `main` (build command `npm run build`, settings in `netlify.toml`).

```bash
npm test && npm run build      # make sure everything passes first
git add -A
git commit -m "Describe your change"
git push origin main
```

Netlify picks up the push and redeploys in a minute or two. Watch progress in the Netlify dashboard under **Deploys**.
