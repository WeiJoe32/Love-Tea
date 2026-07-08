/* menu.js — menu data layer.
 * Loaded second (defer), after i18n.js. Defines: window.loadMenu(onData), window.FALLBACK_MENU.
 * Depends on window.CATEGORY_ORDER (from i18n.js).
 *
 * Load model: stale-while-revalidate.
 *   1. Paint instantly from localStorage cache (or FALLBACK_MENU).
 *   2. Fetch the published Google Sheet CSV in the background (6s timeout).
 *   3. Silently re-render only if the data actually changed. Sheets being down never blanks the UI.
 */

// Live menu source: the Google Sheet's CSV export (sheet is link-shared "anyone can view").
// Serves Access-Control-Allow-Origin: * (verified 2026-07-08) and reflects edits instantly.
// NOTE: if link-sharing is ever turned off, this fetch fails and the site quietly falls
// back to FALLBACK_MENU below — re-enable sharing or switch to a "Publish to web" pub URL.
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/1fNoxj0KoQx0_4evme_JiYMwZbF3eCCb21zDToPhiblI/export?format=csv&gid=0';

// localStorage keys
const LS_CSV = 'lt_menu_csv';
const LS_TS = 'lt_menu_ts';

/* ------------------------------------------------------------------ *
 * parseCSV — RFC-4180-ish char state machine.
 * Handles: quoted fields containing commas/newlines, doubled quotes ("")
 * as a literal quote, CRLF or LF line endings, and a leading UTF-8 BOM.
 * Returns an array of rows, each row an array of string fields.
 * Never uses split(',').
 * ------------------------------------------------------------------ */
function parseCSV(text) {
  if (text == null) return [];
  // Strip a leading BOM if present.
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const n = text.length;

  for (let i = 0; i < n; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {   // doubled quote -> literal quote
          field += '"';
          i++;
        } else {
          inQuotes = false;          // closing quote
        }
      } else {
        field += c;
      }
      continue;
    }

    if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c === '\r') {
      // Swallow CR; the following LF (if any) closes the row.
      if (text[i + 1] === '\n') {
        // handled on next iteration by the \n branch
      } else {
        // lone CR acts as a line break
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      }
    } else {
      field += c;
    }
  }

  // Flush the final field/row (unless the text ended exactly on a newline with no trailing data).
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/* ------------------------------------------------------------------ *
 * rowsToItems — map CSV rows (with a header row) to item objects.
 * Header matching is by lowercased/trimmed name, so columns can be reordered.
 * Returns { category, name_en, name_zh, price, available, sort } objects,
 * with sold-out rows (available starting n/N) filtered out.
 * ------------------------------------------------------------------ */
function rowsToItems(rows) {
  if (!rows || rows.length < 2) return [];
  const header = rows[0].map(h => String(h == null ? '' : h).trim().toLowerCase());
  const idx = {
    category: header.indexOf('category'),
    name_en: header.indexOf('name_en'),
    name_zh: header.indexOf('name_zh'),
    price: header.indexOf('price'),
    available: header.indexOf('available'),
    sort: header.indexOf('sort')
  };

  const get = (r, i) => (i >= 0 && i < r.length ? String(r[i] == null ? '' : r[i]).trim() : '');
  const items = [];

  for (let r = 1; r < rows.length; r++) {
    const raw = rows[r];
    if (!raw) continue;
    // Skip fully blank rows.
    if (raw.length === 1 && get(raw, 0) === '') continue;
    if (raw.every(c => String(c == null ? '' : c).trim() === '')) continue;

    const available = get(raw, idx.available);
    if (/^n/i.test(available)) continue;  // sold out — hidden

    const category = get(raw, idx.category);
    const name_en = get(raw, idx.name_en);
    const name_zh = get(raw, idx.name_zh);
    // A row with no name in either language is noise — skip it.
    if (!category && !name_en && !name_zh) continue;

    items.push({
      category: category,
      name_en: name_en,
      name_zh: name_zh,
      price: get(raw, idx.price),
      available: available,
      sort: get(raw, idx.sort)
    });
  }
  return items;
}

/* ------------------------------------------------------------------ *
 * groupItems — group flat items into contract shape:
 *   [{ category, items:[{name_en, name_zh, price}] }]
 * Category order: CATEGORY_ORDER first, then unknown categories in first-seen order.
 * Within a category: numeric `sort` ascending; blank sort keeps stable row order.
 * ------------------------------------------------------------------ */
function groupItems(items) {
  const order = window.CATEGORY_ORDER || [];
  const buckets = {};       // category -> array of {item, seq}
  const seenOrder = [];     // categories in first-seen order

  items.forEach((it, seq) => {
    const cat = it.category || '';
    if (!buckets[cat]) {
      buckets[cat] = [];
      seenOrder.push(cat);
    }
    buckets[cat].push({ it: it, seq: seq });
  });

  // Final category ordering: known first (in CATEGORY_ORDER), then unknown in first-seen order.
  const ordered = [];
  order.forEach(cat => { if (buckets[cat]) ordered.push(cat); });
  seenOrder.forEach(cat => { if (order.indexOf(cat) === -1) ordered.push(cat); });

  return ordered.map(cat => {
    const entries = buckets[cat].slice();
    entries.sort((a, b) => {
      const an = a.it.sort, bn = b.it.sort;
      const av = an === '' ? NaN : Number(an);
      const bv = bn === '' ? NaN : Number(bn);
      const aNum = !isNaN(av), bNum = !isNaN(bv);
      if (aNum && bNum) return av - bv || a.seq - b.seq;
      if (aNum) return -1;          // numbered items sort before blank-sort items
      if (bNum) return 1;
      return a.seq - b.seq;         // both blank -> stable
    });
    return {
      category: cat,
      items: entries.map(e => ({
        name_en: e.it.name_en,
        name_zh: e.it.name_zh,
        price: e.it.price
      }))
    };
  });
}

// Convenience: CSV text -> grouped contract shape.
function parseMenuCSV(text) {
  return groupItems(rowsToItems(parseCSV(text)));
}

/* ------------------------------------------------------------------ *
 * FALLBACK_MENU — shown when the sheet is unreachable and there is no cache.
 * Snapshot of the real shop menu (drink/waffle prices from counter signs,
 * 2026-07-08). Bakery/cakes/bubble-tea prices pending — blank until Wei Jie
 * fills them in the sheet; mirror them here afterwards.
 * ------------------------------------------------------------------ */
window.FALLBACK_MENU = [
  { category: 'bakery', items: [
    { name_en: 'Kaya Puff', name_zh: '咖椰角', price: '' },
    { name_en: 'Curry Bun', name_zh: '咖喱面包', price: '' },
    { name_en: 'Mushroom Cream Bun', name_zh: '蘑菇奶油面包', price: '' },
    { name_en: 'Butter Bread', name_zh: '牛油面包', price: '' },
    { name_en: 'Tornado', name_zh: '龙卷风', price: '' }
  ]},
  { category: 'cakes', items: [
    { name_en: 'Jagung Layer Cake', name_zh: '玉米千层糕', price: '' },
    { name_en: 'Cheese Layer Cake', name_zh: '芝士千层糕', price: '' },
    { name_en: 'Pandan Chiffon', name_zh: '班兰戚风', price: '' }
  ]},
  { category: 'waffles', items: [
    { name_en: 'Plain Waffle', name_zh: '原味华夫饼', price: '$2.00' },
    { name_en: 'Nutella Waffle', name_zh: '巧克力榛子酱华夫饼', price: '$3.00' },
    { name_en: 'Lotus Biscoff Waffle', name_zh: 'Lotus Biscoff 华夫饼', price: '$3.00' },
    { name_en: 'Waffle · 1 Flavor', name_zh: '华夫饼 · 一个馅料', price: '$2.50' },
    { name_en: 'Waffle · 2 Flavors', name_zh: '华夫饼 · 两个馅料', price: '$3.00' },
    { name_en: 'Flavors: Kaya, Red Bean, Peanut, Cheese, Butter, Strawberry, Chocolate, Blueberry', name_zh: '馅料：咖椰、红豆、花生、芝士片、牛油、草莓、巧克力、蓝莓', price: '' }
  ]},
  { category: 'bubble-tea', items: [
    { name_en: 'Hazelnut Milk Tea', name_zh: '榛果奶茶', price: '' },
    { name_en: 'Grass Jelly Milk Tea', name_zh: '仙草奶茶', price: '' }
  ]},
  { category: 'coffee', items: [
    { name_en: 'Coffee O', name_zh: '咖啡乌', price: 'Hot $1.50 / $1.90 · Iced $2.20' },
    { name_en: 'Coffee', name_zh: '咖啡', price: 'Hot $1.60 / $2.00 · Iced $2.30' },
    { name_en: 'Yuan Yang', name_zh: '鸳鸯', price: 'Hot $1.60 / $2.00 · Iced $2.30' },
    { name_en: 'Coffee C', name_zh: '咖啡丝', price: 'Hot $1.70 / $2.10 · Iced $2.40' },
    { name_en: 'Three Layer Coffee', name_zh: '三色咖啡', price: 'Iced $2.80' },
    { name_en: 'Coffee Ais Cin Cau', name_zh: '仙草冰咖啡', price: 'Iced $3.20' }
  ]},
  { category: 'tea', items: [
    { name_en: 'Chinese Tea', name_zh: '中国茶', price: 'Hot $1.50 / $1.90' },
    { name_en: 'Tea O', name_zh: '茶乌', price: 'Hot $1.50 / $1.90 · Iced $2.20' },
    { name_en: 'Tea', name_zh: '奶茶', price: 'Hot $1.60 / $2.00 · Iced $2.30' },
    { name_en: 'Tea C', name_zh: '奶茶丝', price: 'Hot $1.70 / $2.10 · Iced $2.40' },
    { name_en: 'Lemon Tea', name_zh: '柠檬茶', price: 'Hot $1.80 / $2.20 · Iced $2.50' },
    { name_en: 'Honey Lemon', name_zh: '蜂蜜柠檬', price: 'Hot $1.80 / $2.20 · Iced $2.50' },
    { name_en: 'Tea O Lime', name_zh: '酸柑茶', price: 'Hot $1.80 / $2.20 · Iced $2.50' },
    { name_en: 'Three Layer Tea', name_zh: '三色茶', price: 'Iced $2.80' },
    { name_en: 'Tea Ais Cin Cau', name_zh: '仙草冰奶茶', price: 'Iced $3.20' }
  ]},
  { category: 'milo', items: [
    { name_en: 'Milo O', name_zh: '美禄乌', price: 'Hot $1.90 / $2.30 · Iced $2.60' },
    { name_en: 'Milo', name_zh: '美禄', price: 'Hot $1.90 / $2.30 · Iced $2.60' },
    { name_en: 'Milo C', name_zh: '美禄丝', price: 'Hot $2.00 / $2.40 · Iced $2.70' },
    { name_en: 'Milo Dinosaur', name_zh: '恐龙美禄', price: 'Iced $3.10' }
  ]},
  { category: 'nescafe', items: [
    { name_en: 'Nescafe O', name_zh: '雀巢咖啡乌', price: 'Hot $1.60 / $2.00 · Iced $2.30' },
    { name_en: 'Nescafe', name_zh: '雀巢咖啡', price: 'Hot $1.70 / $2.10 · Iced $2.40' },
    { name_en: 'Nescafe C', name_zh: '雀巢咖啡丝', price: 'Hot $1.80 / $2.20 · Iced $2.50' }
  ]},
  { category: 'drinks', items: [
    { name_en: 'Ai-Yu Ice Tea', name_zh: '爱玉冰茶', price: '' },
    { name_en: 'Soybean Milk', name_zh: '豆浆', price: '' },
    { name_en: 'Soybean Curd', name_zh: '豆花', price: '' }
  ]}
];

/* ------------------------------------------------------------------ *
 * localStorage helpers — wrapped for private mode / disabled storage.
 * ------------------------------------------------------------------ */
function lsGet(key) {
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}
function lsSet(key, val) {
  try { window.localStorage.setItem(key, val); } catch (e) { /* ignore */ }
}

/* ------------------------------------------------------------------ *
 * loadMenu(onData) — the public API.
 *   1. Synchronously calls onData with cached parse (if valid) else FALLBACK_MENU.
 *   2. If SHEET_CSV_URL is set, fetches fresh CSV (6s timeout). On success, if the
 *      grouped result is non-empty AND the raw CSV differs from cache, calls onData
 *      again with fresh data and updates the cache. Any error → console.warn only.
 * ------------------------------------------------------------------ */
window.loadMenu = function loadMenu(onData) {
  if (typeof onData !== 'function') return;

  const cachedCsv = lsGet(LS_CSV);
  let painted = false;

  // 1) Instant paint from cache, falling back to the bundled snapshot.
  if (cachedCsv) {
    try {
      const groups = parseMenuCSV(cachedCsv);
      if (groups && groups.length) {
        onData(groups);
        painted = true;
      }
    } catch (e) {
      console.warn('[menu] cached CSV parse failed, using fallback:', e);
    }
  }
  if (!painted) {
    onData(window.FALLBACK_MENU);
  }

  // 2) Background revalidate.
  if (!SHEET_CSV_URL) return;
  if (typeof fetch !== 'function') return;

  let controller = null;
  let timer = null;
  try {
    controller = new AbortController();
    timer = setTimeout(function () { try { controller.abort(); } catch (e) {} }, 6000);
  } catch (e) {
    controller = null;   // very old browser — fetch without abort
  }

  const opts = controller ? { signal: controller.signal, cache: 'no-store' } : { cache: 'no-store' };

  fetch(SHEET_CSV_URL, opts)
    .then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    })
    .then(function (text) {
      const fresh = parseMenuCSV(text);
      if (!fresh || !fresh.length) {
        console.warn('[menu] fresh CSV produced no items — keeping current menu.');
        return;
      }
      if (text === cachedCsv) return;   // unchanged, nothing to do
      lsSet(LS_CSV, text);
      lsSet(LS_TS, String(Date.now()));
      onData(fresh);
    })
    .catch(function (err) {
      if (timer) clearTimeout(timer);
      console.warn('[menu] sheet fetch failed, keeping current menu:', err && err.message ? err.message : err);
    });
};

// Expose the parser for tests / debugging (harmless in the browser).
window.parseCSV = parseCSV;
window.parseMenuCSV = parseMenuCSV;
