# instruction-love-tea

> Project instruction file — treat as the `CLAUDE.md` for this folder.
> **This repo is PUBLIC.** Nothing goes in this file that isn't already visible on the live site.

## What it is
NFC-tap landing page for **Love Tea Cafe** — bakery, bubble tea & kopi at 166 Bukit Merah Central, Singapore 150166 (Floor 1, Bukit Merah Town Centre, behind NTUC). Open daily 7:15am–9:30pm. Customer taps an NFC tag at the counter → phone opens this page → sees the live menu, orders on WhatsApp, gets directions, leaves a Google review.

Pilot #1 of the NFC-Tap product line. Live URL (final — NFC tags are written with it, never rename the repo): **https://weijoe32.github.io/Love-Tea/**

## How to run locally
```powershell
cd "Website/Love-Tea"
python -m http.server 8322
# open http://localhost:8322 — hard refresh (Ctrl+Shift+R) after edits
```

## How to deploy
Commit + push inside this folder (repo `WeiJoe32/Love-Tea`, branch `main`, GitHub Pages from root). Pages redeploys in ~1 min.

## Files
| File | Purpose |
|------|---------|
| `index.html` | The whole page: cinematic green hero (full viewport) → menu → action buttons → hours/location → footer |
| `style.css` | Design tokens in `:root`, `.liquid-glass`, `blurFadeUp` keyframes, Ken Burns hero, sticky action bar |
| `app.js` | `CONFIG` (all links/numbers), menu rendering, language toggle, open-now chip, WhatsApp link builder |
| `menu.js` | `SHEET_CSV_URL`, CSV fetch + parser, stale-while-revalidate cache, `FALLBACK_MENU` snapshot |
| `i18n.js` | `I18N` (en/zh UI strings), `CATEGORY_ORDER`, `CATEGORY_LABELS` |
| `assets/` | logo, hero photos (`hero-1.jpg`…), favicon |

Script load order in `index.html`: `i18n.js` → `menu.js` → `app.js` (all `defer`).

## Where to edit what
- **Menu items/prices** → the Google Sheet (see below). Code never needs touching for menu changes.
- **Phone / WhatsApp / Grab / Maps / review links** → `CONFIG` object at the top of `app.js`.
- **Any UI text (both languages)** → `i18n.js`.
- **Colors / spacing / fonts** → `:root {}` block in `style.css`.
- **Fallback menu snapshot** (shown if Sheets is unreachable) → `FALLBACK_MENU` in `menu.js`. Refresh it whenever the real menu changes significantly.

## Menu backend — Google Sheets
Sheet tab `love-tea`, columns (header names are load-bearing, order isn't):

| category | name_en | name_zh | price | available | sort |
|----------|---------|---------|-------|-----------|------|
| bakery | Kaya Puff | 咖椰角 | $1.20 | Y | 1 |

- `category`: one of `bakery, cakes, bubble-tea, kopi, drinks, waffles` (unknown slugs still render, at the end).
- `price`: free text, shown verbatim (`$1.20`, `$2.80 / $3.30`).
- `available`: blank or `Y` = shown; starts with `N`/`n` = hidden (sold out — don't delete rows).
- `sort`: number within category; blank = sheet row order.

**Publish once:** File → Share → **Publish to web** → select the `love-tea` tab only → **CSV** → publish → copy the `…/pub?gid=…&single=true&output=csv` URL into `SHEET_CSV_URL` in `menu.js`. Keep "Automatically republish when changes are made" ticked. Edits show on the site within ~5 minutes (plus a page refresh).

**Load behavior:** page paints instantly from localStorage cache (or `FALLBACK_MENU`), fetches the sheet in the background with a 6s timeout, silently re-renders if it changed. Sheets being down never blanks the site.

## Agent contract (build-time: backend and frontend built in parallel against this)

**Globals:** `i18n.js` defines `window.I18N`, `window.CATEGORY_ORDER`, `window.CATEGORY_LABELS`. `menu.js` defines `window.loadMenu(onData)` (may call back twice: cache/fallback first, fresh data later; `onData(groups)` where `groups = [{category, items:[{name_en, name_zh, price}]}]` in display order) and `window.FALLBACK_MENU` (same shape). `app.js` defines `window.CONFIG` (top of file: `WA_NUMBER`, `PHONE`, `GRAB_URL`, `MAPS_URL`, `REVIEW_URL`, `FB_URL`, `HOURS: {open:'07:15', close:'21:30'}`) and `window.setLang(lang)`.

**Required element IDs (frontend provides, app.js wires):**
`#lang-toggle` · `#open-chip` · `#menu-root` · `#menu-chips` (category chip row) · `#hamburger` · `#mobile-menu` · action buttons `#btn-wa #btn-review #btn-maps #btn-grab #btn-call #btn-fb` · sticky-bar duplicates `#bar-wa #bar-call #bar-maps`.

**Menu markup emitted by app.js into `#menu-root`** (v2 card design, 2026-07-08):
```html
<section class="menu-category" id="cat-<slug>">           <!-- white card, scroll-reveal -->
  <div class="menu-category-head">
    <span class="menu-cat-icon"><i data-lucide="…"></i></span>
    <div class="menu-category-titles">
      <h2 class="menu-category-title">…</h2>               <!-- active language -->
      <span class="menu-category-sub">…</span>             <!-- the other language -->
    </div>
  </div>
  <ul class="menu-list">
    <li class="menu-item">                                 <!-- + .menu-item-note for priceless info lines -->
      <span class="menu-item-name">…</span>
      <span class="menu-item-price">
        <!-- plain text, OR colored chips: -->
        <span class="price-chip hot">Hot $1.50 / $1.90</span>
        <span class="price-chip iced">Iced $2.20</span>
      </span>
    </li>
  </ul>
</section>
```
Prices containing "Hot"/"Iced" are split on `·` into red/blue chips (mirrors the shop's counter signs). Category icons come from `CAT_ICONS` in `app.js`; scroll-spy highlights the active chip in `#menu-chips`.

**`data-i18n` keys (frontend puts on elements, app.js swaps textContent):**
`nav_menu, nav_order, nav_find, hero_tagline, hero_title, hero_sub, btn_view_menu, btn_whatsapp, btn_review, btn_directions, btn_grab, btn_call, btn_fb, chip_open, chip_closed, reviews_label, menu_title, menu_live_note, actions_title, hours_title, hours_daily, find_title, address_line, landmark, footer_tagline, footer_by`
(`chip_open`/`chip_closed` are handled by the open-now code, not the generic swapper.)

**Conventions:** relative asset paths only (`assets/logo.png`, never `/assets/…`) — the site lives under the `/Love-Tea/` subpath. All animation respects `?noanim` and `prefers-reduced-motion`. Hero photos that 404 must degrade silently to the CSS green gradient.

## Google Sheet template

Create one sheet, name the tab **`love-tea`**, put these headers in **row 1** exactly (lowercase), then one item per row. This is the current `FALLBACK_MENU` — paste it in as the starting point (prices are placeholders, replace with real ones).

| category | name_en | name_zh | price | available | sort |
|------------|----------------------|--------------|-------|-----------|------|
| bakery | Kaya Puff | 咖椰角 | $1.20 | Y | 1 |
| bakery | Curry Bun | 咖喱面包 | $1.50 | Y | 2 |
| bakery | Mushroom Cream Bun | 蘑菇奶油面包 | $1.60 | Y | 3 |
| cakes | Jagung Layer Cake | 玉米千层糕 | $2.00 | Y | 1 |
| cakes | Cheese Layer Cake | 芝士千层糕 | $2.00 | Y | 2 |
| cakes | Pandan Chiffon | 班兰戚风 | $1.50 | Y | 3 |
| bubble-tea | Hazelnut Milk Tea | 榛果奶茶 | $2.80 | Y | 1 |
| bubble-tea | Grass Jelly Milk Tea | 仙草奶茶 | $2.80 | Y | 2 |
| kopi | Kopi | 咖啡 | $1.20 | Y | 1 |
| kopi | Kopi C | 咖啡C | $1.40 | Y | 2 |
| kopi | Teh | 茶 | $1.20 | Y | 3 |
| drinks | Ai-Yu Ice Tea | 爱玉冰茶 | $2.50 | Y | 1 |
| drinks | Soybean Milk | 豆浆 | $1.50 | Y | 2 |
| drinks | Soybean Curd | 豆花 | $1.50 | Y | 3 |
| waffles | Waffle | 松饼 | $2.00 | Y | 1 |

**Column meaning:** `category` = section (use only: bakery, cakes, bubble-tea, kopi, drinks, waffles). `name_en` / `name_zh` = the two languages. `price` = typed exactly as shown on the site (`$1.20`, or `$2.80 / $3.30`). `available` = `Y` to show, `N` to hide (sold out). `sort` = order inside its section (small number first).

### Editing guide — for mom (改菜单 5 步)

1. **Change a price** — click the price cell, type the new price, press Enter. 改价格：点价格格子，输入新价格，按 Enter。
2. **Sold out today** — put `N` in that row's `available` column (don't delete the row). Put `Y` back when it's available again. 卖完了：在 `available` 那格写 `N`（别删行），有货再改回 `Y`。
3. **Add a new item** — go to a new empty row, fill in all 6 columns. 加新品：在空白行填满 6 格。
4. **Remove an item for good** — right-click the row number → Delete row. 永久删掉：右键行号 → 删除行。
5. **Nothing else to do** — the website updates by itself in about 5 minutes (customers refresh the page to see it). 做完就好：网站约 5 分钟自动更新（顾客刷新页面就看到）。

> One-time setup by Wei Jie: File → Share → **Publish to web** → pick the `love-tea` tab → **CSV** → Publish → copy the `pub?gid=…&single=true&output=csv` link into `SHEET_CSV_URL` at the top of `menu.js`. Keep "Automatically republish when changes are made" ticked.

## Status
- 2026-07-08 — project started. Placeholder menu/prices/contact until Wei Jie supplies real ones from the shop.
- 2026-07-08 — backend shipped: `i18n.js`, `menu.js`, `app.js` (data layer, CSV parser, i18n, open-now chip, action wiring). Parser passes 13/13 unit tests. Awaiting real menu/prices/contact + published sheet URL.
