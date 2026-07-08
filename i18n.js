/* i18n.js — UI strings (en / zh) + menu category metadata.
 * Loaded first (defer). Defines: window.I18N, window.CATEGORY_ORDER, window.CATEGORY_LABELS.
 * Every data-i18n key in the agent contract is covered in BOTH languages.
 * Chinese shop name confirmed by Wei Jie 2026-07-08: 爱心茶 (ai xin cha).
 */
window.I18N = {
  en: {
    // <title> — swapped on language change
    doc_title: 'Love Tea Cafe · Bukit Merah',

    // nav
    nav_menu: 'Menu',
    nav_order: 'Order',
    nav_find: 'Find us',

    // hero
    hero_tagline: 'Love Tea Cafe · Bukit Merah',
    hero_title: 'Fresh bakes. Real tea.',
    hero_sub: 'Kaya puffs, layer cakes, bubble tea and kopi — baked and brewed daily since morning.',
    btn_view_menu: 'View menu',

    // open-now chip (handled by the open-now code, not the generic swapper)
    chip_open: 'Open now · till 9:30pm',
    chip_closed: 'Closed · opens 7:15am',

    // reviews
    reviews_label: 'Loved by the neighbourhood',

    // menu
    menu_title: 'Menu',
    menu_live_note: 'Updated live from the shop. Drink prices: Hot M / L · Iced.',

    // action buttons
    actions_title: 'Order & find us',
    btn_whatsapp: 'Order on WhatsApp',
    btn_review: 'Leave a review',
    btn_directions: 'Get directions',
    btn_grab: 'Order on GrabFood',
    btn_call: 'Call the shop',
    btn_fb: 'Facebook',

    // hours
    hours_title: 'Opening hours',
    hours_daily: 'Daily · 7:15am – 9:30pm',

    // find us
    find_title: 'Find us',
    address_line: '166 Bukit Merah Central, #01, Singapore 150166',
    landmark: 'Floor 1, Bukit Merah Town Centre — behind NTUC FairPrice.',

    // footer
    footer_tagline: 'Baked fresh, brewed with love.',
    footer_by: 'Site by Reruto'
  },

  zh: {
    doc_title: '爱心茶 · 红山',

    nav_menu: '菜单',
    nav_order: '点餐',
    nav_find: '找到我们',

    hero_tagline: '爱心茶 · 红山',
    hero_title: '现烤面包，好茶。',
    hero_sub: '咖椰角、千层糕、珍珠奶茶和咖啡 —— 每天清早现烤现泡。',
    btn_view_menu: '看菜单',

    chip_open: '营业中 · 至晚上9:30',
    chip_closed: '已打烊 · 早上7:15开门',

    reviews_label: '街坊都爱',

    menu_title: '菜单',
    menu_live_note: '菜单实时更新。饮料价格：热 中杯/大杯 · 冰。',

    actions_title: '点餐 · 找到我们',
    btn_whatsapp: '用 WhatsApp 点餐',
    btn_review: '留下评价',
    btn_directions: '导航前往',
    btn_grab: '用 GrabFood 点餐',
    btn_call: '致电门店',
    btn_fb: 'Facebook',

    hours_title: '营业时间',
    hours_daily: '每天 · 早上7:15 – 晚上9:30',

    find_title: '找到我们',
    address_line: '166 Bukit Merah Central, #01, 新加坡 150166',
    landmark: '红山镇中心一楼 —— NTUC 平价超市后方。',

    footer_tagline: '现烤现做，用心冲泡。',
    footer_by: '网站制作 · Reruto'
  }
};

// Display order of menu categories. Unknown categories from the sheet append after these.
// Matches the shop's real counter signs: Waffle Menu + Traditional Beverages (Coffee/Tea/Milo/Nescafe).
window.CATEGORY_ORDER = ['bakery', 'cakes', 'waffles', 'bubble-tea', 'coffee', 'tea', 'milo', 'nescafe', 'kopi', 'drinks'];

// Category heading labels per language.
window.CATEGORY_LABELS = {
  bakery: { en: 'Bakery', zh: '面包糕点' },
  cakes: { en: 'Cakes', zh: '蛋糕' },
  waffles: { en: 'Waffles', zh: '华夫饼' },
  'bubble-tea': { en: 'Bubble Tea', zh: '珍珠奶茶' },
  coffee: { en: 'Coffee', zh: '咖啡' },
  tea: { en: 'Tea', zh: '茶' },
  milo: { en: 'Milo', zh: '美禄' },
  nescafe: { en: 'Nescafe', zh: '雀巢咖啡' },
  kopi: { en: 'Kopi & Teh', zh: '咖啡·茶' },
  drinks: { en: 'Drinks', zh: '饮料' }
};
