# Quantum Prints website

A static site. No server, no build step. It has 3 tabs: 3D printing, PCB fabrication and Quantabot.

## Files

| File | What it holds |
|---|---|
| `index.html` | The page |
| `css/style.css` | Colours, fonts, layout |
| `js/config.js` | **All prices, limits, colours, contact details. Edit this one most.** |
| `js/content.js` | Reviews, Quantabot feature list (`botFeatures`), roadmap, vote list |
| `js/app.js` | The page logic |
| `js/stl.js`, `js/gerber.js`, `js/zip.js`, `js/pricing.js` | STL reader, Gerber checker, zip reader, price formulas |
| `media/` | Your photos and videos. `media/gallery.json` is the list the site reads. The Upload media button writes both. |

## Change a price (about 1 minute)

1. On GitHub, open `js/config.js`.
2. Press the pencil icon.
3. Change the number. Examples:
   - PLA filament cost: `costPerKg: 2600` under `materials` then `PLA`.
   - PETG filament cost: `costPerKg: 3000`. This is a **placeholder**. Set your real price, then change `confirmed: false` to `confirmed: true`. That removes the "Price to be confirmed" tag.
   - Your profit: `materialMarkup` and `machineRatePerHour` in the `print3d` block.
   - Minimum order: `minOrder: 200`.
   - Out of stock colour: change `inStock: true` to `false`.
   - **PCB prices you set yourself.** These start empty (`null`). Until you set a number, the site shows "We quote it" for that line and leaves it out of the total (the total shows "Total so far" and a `+`). Set them when you know your costs:
     - Solder mask: `maskPerCm2` in the `pcb` block. Example: `maskPerCm2: 4`.
     - Tin coating: `tinningPerCm2`. Example: `tinningPerCm2: 5`.
     - PCB design fees: the three `fee:` values in `design.tiers` (Simple, Standard, Complex). Example: `fee: 1500`.
4. Press "Commit changes". GitHub Pages updates the site in about 1 minute.

### Change prices with no commit (optional)

1. Create a public GitHub Gist. Name the file `prices.json`.
2. Put only the values you want to change in it, in the same shape as `config.js`. Example:

```json
{ "print3d": { "materials": { "PLA": { "costPerKg": 2800 } }, "minOrder": 250 } }
```

3. Press "Raw" on the Gist and copy that link.
4. Paste the link in `config.js` as `remoteConfigUrl: 'https://gist.githubusercontent.com/...'` and commit once.
5. From now on, edit the Gist. The site reads it on every visit. A bad JSON file is ignored, and the site uses `config.js`.

## How the 3D price is worked out

1. The browser reads the STL file and measures volume, surface area and size.
2. Plastic used = wall shell (`shellMm`) + inside fill (Light 15 %, Standard 25 %, Strong 50 %).
   The infill pattern (Grid, Lines, Triangles, Honeycomb, Gyroid) changes print time only. Each pattern has a `timeFactor` in `patterns` (Lines 0.90 is fastest, Honeycomb 1.15 is slowest). Edit those numbers to match your slicer.
3. Print time = plastic used / flow rate, plus a few seconds per layer. Flow rate = line width x layer height x speed.
4. Price = setup fee + filament cost x waste x markup + print hours x hourly rate. Then quantity discount, rush surcharge, minimum order, and rounding to 10 KES.

To tune it: print 3 real parts. Compare the site's weight and time with your slicer. If the site is too low or high, change `shellMm`, `speedMmPerSec` or `timeSafety`.

## PCB services and options

The customer picks one of 4 service levels. All of them include the board.

| Level | What the customer gets | What the price adds |
|---|---|---|
| Board only | A bare board. They buy and solder the parts. | Nothing extra |
| Board and soldering | They bring the parts. You solder them. | Soldering per joint (`solderPerThtJoint`, `solderPerSmdPad`), +1 day |
| Board and parts | You buy the parts. They come unsoldered. | `partsHandlingFee` + the parts cost they enter + `partsMarkupPct` |
| Board, parts and soldering | You buy and solder the parts. | Both of the above |

- **Solder mask:** one choice, green, because it is the only colour you have. Price: `maskPerCm2` (you set it). It adds `maskExtraDays` day.
- **Copper finish:** bare copper or tin coated (`tinningPerCm2`, you set it).
- **Parts:** the customer writes a parts list. They may enter the parts cost for one board. If they leave it empty, the report says "please price from my list" and you price the parts on WhatsApp.
- **Design it for me:** 3 tiers in `design.tiers` (Simple, Standard, Complex). You set the fees (they start as `null`, so the site says "Price on request"). You can also change the part counts there. The customer can ask for design files only, or design and make the board. Design time (`design.days`) is added to the delivery time. Soldering and parts for a designed board are priced after the design is final.

## PCB checker

The customer drops a Gerber zip. The browser reads it and finds the board size, layers, holes, thinnest track and SMD pad spacing.
Every hole is drilled at `drillMm` (1.0 mm, your only bit). Holes larger than that are flagged, because you cannot drill them. Smaller holes are drilled at 1.0 mm, and the checker warns the customer to check their pad size. It then says OK, NOTE or NO using the limits in `config.js` under `pcb` then `limits`. Change those numbers to match what your bench can do.

## Delivery

The site never guesses the delivery fee. The customer picks a Nairobi area. You ask a rider and reply on WhatsApp with the full cost.

## Photos and videos (Upload media)

The gallery and the "Boards we have made" block start empty. You fill them from the site itself. Every visitor on every device then sees them.

**One-time set-up (about 3 minutes, once per browser you upload from):**

1. Open <https://github.com/settings/personal-access-tokens/new>.
2. Token name: `Quantum Prints site`. Expiration: 1 year.
3. Repository access: "Only select repositories". Pick `Risase/quantumprints`.
4. Repository permissions: set **Contents** to **Read and write**.
5. Press "Generate token". Copy it.
6. On the site, press "Admin" in the footer, then "+ Upload media". Paste the token in the Connect box.

The token stays in that browser only. It is never in the code. If it expires or you lose the device, make a new one and delete the old one on GitHub.

**To upload:** Admin, then "+ Upload media". Choose a photo or video, a title, and where it shows (3D print or PCB board). The site makes photos smaller, saves the file in `media/` on GitHub and updates `media/gallery.json`. Other devices see it after about 1 minute (GitHub Pages rebuilds). Videos must be under 25 MB.

**To delete:** Admin mode, then press Delete on a tile (after you reload the page, for a new upload). It removes the file and the list entry.

Admin mode stays on in that browser until you press "Admin" again. Visitors never see the upload buttons.

## Quantabot feature list

Edit `botFeatures` in `js/content.js`. Each feature has a `name`, a short `text` and a `status`: `working`, `testing` or `planned`. The statuses were set with care but they are a first guess. Check them, because you know what works today. Do not write part names or service names there: the page is public.

## Before you go live

- [ ] Set your PCB prices: `maskPerCm2`, `tinningPerCm2` and the 3 design fees (see "Change a price").
- [ ] Set the real PETG price and `confirmed: true`.
- [ ] Connect GitHub once (see "Photos and videos") and upload your first photos.
- [ ] Check the Quantabot feature statuses in `content.js`.
- [ ] Add real reviews to `content.js` in `reviews: []` with `verified: true` (only for customers who really bought).
- [ ] Update `waitlist.publicCount` in `config.js` with your real waitlist count. It stays hidden while it is 0.
- [ ] Optional: get a free key at web3forms.com and set `web3formsKey`.

## What a static site cannot do

This site has no server. That means:

- **Files do not reach you by themselves.** The customer's STL or Gerber file is read in their browser only. The request text opens in WhatsApp or email, and the customer attaches the file in that chat. The site tells them this.
- **Reviews, waitlist signups and votes are saved in the visitor's own browser.** They do not appear for other visitors. To publish a review, add it to `content.js`. Waitlist signups reach you when the visitor presses the WhatsApp or email button, or automatically if you set `web3formsKey`.
- **Uploaded media is shared** (it goes through GitHub, see above). Nothing else is shared between devices.

If you later want signups, reviews and files to arrive in one place, the next step is a small backend (for example Firebase or Supabase). The site is built so that step can be added without a redesign.

## Get found on Google

The page has a title, description, social-share image, business data (name, phone, email, Nairobi), `sitemap.xml` and `robots.txt`. These help Google understand the site. They do not make Google list it. You must tell Google the site exists:

1. Open <https://search.google.com/search-console> and sign in with your Google account.
2. Add a property. Choose **URL prefix** (not Domain). Enter `https://risase.github.io/quantumprints/`.
3. Choose the **HTML tag** method. Copy the `<meta name="google-site-verification" ...>` line.
4. Paste it in `index.html`, where the comment says "GOOGLE VERIFICATION". Commit. Wait 1 minute. Press Verify.
5. In Search Console, open **Sitemaps**. Enter `sitemap.xml`. Press Submit.
6. Open **URL inspection**, paste the site address, and press **Request indexing**.

Google needs days to weeks to list a new site. Search for `Quantum Prints Nairobi` to test.

**If you get a custom domain,** change the address in 4 places: `canonical` and the `og:` tags in `index.html`, the JSON-LD block in `index.html`, `sitemap.xml`, and `robots.txt`. Then add the new address as a new Search Console property.

Also make a free **Google Business Profile** (business.google.com). It helps most for searches like "3D printing Nairobi".

## Publish on GitHub Pages

The site lives in the repository `Risase/quantumprints`, in the root folder.

1. Repository Settings, then Pages.
2. Source: "Deploy from a branch". Branch: `main`, folder `/ (root)`.
3. The site goes live at `https://risase.github.io/quantumprints/`.
4. Every commit to `main` updates the site in about 1 minute.

## Browsers

Works in current Chrome, Edge, Firefox and Safari on phone and desktop. Reading a `.zip` needs a browser from 2023 or later. If the browser is older, the customer can upload the loose `.gbr` and `.drl` files instead.
