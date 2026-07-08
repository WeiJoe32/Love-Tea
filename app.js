/* app.js — glue layer.
 * Loaded third (defer), after i18n.js and menu.js.
 * Owns: CONFIG, language toggle, menu rendering, category chips, action buttons,
 * hamburger menu, and the open-now chip. Defines window.CONFIG and window.setLang.
 *
 * Everything is null-guarded: the frontend may not have shipped every element yet,
 * and a missing element must never throw.
 */

/* ------------------------------------------------------------------ *
 * CONFIG — all links & numbers. Replace placeholders with real values.
 * ------------------------------------------------------------------ */
window.CONFIG = {
  WA_NUMBER: '6598575662',
  PHONE: '+6598575662',
  GRAB_URL: 'https://food.grab.com/sg/en/restaurant/love-tea-cafe-bukit-merah-delivery/4-C342LZDTCLLUJX',
  MAPS_URL: 'https://maps.app.goo.gl/o5TVLdFAW9Ypamcv7',
  REVIEW_URL: 'https://search.google.com/local/writereview?placeid=ChIJUeMY6NYb2jERrW8U8NnkReE',
  FB_URL: 'https://www.facebook.com/LoveTEA.sg/',
  HOURS: { open: '07:15', close: '21:30' }
};

(function () {
  'use strict';

  var CONFIG = window.CONFIG;
  var I18N = window.I18N || { en: {}, zh: {} };
  var CATEGORY_LABELS = window.CATEGORY_LABELS || {};

  // ---- tiny helpers -------------------------------------------------
  var el = function (id) { return document.getElementById(id); };
  var t = function (key) {
    var pack = I18N[currentLang] || {};
    if (pack[key] != null) return pack[key];
    var enPack = I18N.en || {};
    return enPack[key] != null ? enPack[key] : '';
  };

  var currentLang = 'en';
  var lastGroups = [];        // last rendered menu, kept for re-render on lang change
  var openChipTimer = null;

  // ---- language -----------------------------------------------------
  function readInitialLang() {
    var stored = null;
    try { stored = window.localStorage.getItem('lt_lang'); } catch (e) {}
    if (stored === 'en' || stored === 'zh') return stored;
    var nav = (navigator.language || navigator.userLanguage || 'en');
    return nav.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  }

  // window.setLang — swaps every [data-i18n] textContent, <html lang>, document.title,
  // the toggle's own label, and re-renders the menu in the new language.
  window.setLang = function setLang(lang) {
    if (lang !== 'en' && lang !== 'zh') lang = 'en';
    currentLang = lang;

    // generic [data-i18n] swap
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (!key) continue;
      // chip_open / chip_closed are owned by the open-now code — skip here.
      if (key === 'chip_open' || key === 'chip_closed') continue;
      var val = t(key);
      if (val !== '') nodes[i].textContent = val;
    }

    // <html lang> + document title
    if (document.documentElement) document.documentElement.setAttribute('lang', lang);
    var title = t('doc_title');
    if (title) document.title = title;

    // toggle shows the OTHER language it will switch to
    var toggle = el('lang-toggle');
    if (toggle) {
      var langLabel = toggle.querySelector('.lang-label');
      (langLabel || toggle).textContent = (lang === 'en') ? '中文' : 'EN';
    }

    // re-render menu + chips + open chip in the new language
    if (lastGroups && lastGroups.length) render(lastGroups);
    updateOpenChip();
  };

  // ---- menu rendering ----------------------------------------------
  function itemName(item) {
    if (currentLang === 'zh') {
      return (item.name_zh && item.name_zh !== '') ? item.name_zh : (item.name_en || '');
    }
    // en (and any other lang): prefer english, fall back to zh if english blank
    return (item.name_en && item.name_en !== '') ? item.name_en : (item.name_zh || '');
  }

  function categoryLabel(slug) {
    var lbl = CATEGORY_LABELS[slug];
    if (lbl && lbl[currentLang]) return lbl[currentLang];
    if (lbl && lbl.en) return lbl.en;
    return slug || '';
  }

  // Lucide icon per category (unknown categories get a generic one).
  var CAT_ICONS = {
    bakery: 'croissant', cakes: 'cake-slice', waffles: 'grid-3x3',
    'bubble-tea': 'cup-soda', coffee: 'coffee', tea: 'leaf',
    milo: 'milk', nescafe: 'coffee', kopi: 'coffee', drinks: 'glass-water'
  };

  // The category label in the language the page is NOT currently showing.
  function categoryLabelOther(slug) {
    var lbl = CATEGORY_LABELS[slug];
    var other = (currentLang === 'zh') ? 'en' : 'zh';
    return (lbl && lbl[other]) ? lbl[other] : '';
  }

  // Price cell. "Hot $1.50 / $1.90 · Iced $2.20" becomes colored chips
  // (red = hot, blue = iced — same coding as the shop's counter signs);
  // plain prices render as before.
  function priceNode(priceText) {
    var price = document.createElement('span');
    price.className = 'menu-item-price';
    if (!priceText) return price;
    if (/hot|iced/i.test(priceText)) {
      priceText.split('·').forEach(function (part) {
        part = part.trim();
        if (!part) return;
        var chip = document.createElement('span');
        chip.className = 'price-chip ' +
          (/^iced/i.test(part) ? 'iced' : (/^hot/i.test(part) ? 'hot' : 'plain'));
        chip.textContent = part;
        price.appendChild(chip);
      });
    } else {
      price.textContent = priceText;
    }
    return price;
  }

  // Emits the menu card markup into #menu-root.
  function render(groups) {
    lastGroups = groups || [];
    var root = el('menu-root');
    if (!root) return;

    // clear
    while (root.firstChild) root.removeChild(root.firstChild);

    lastGroups.forEach(function (group) {
      if (!group || !group.items || !group.items.length) return;

      var section = document.createElement('section');
      section.className = 'menu-category';
      section.id = 'cat-' + group.category;

      var head = document.createElement('div');
      head.className = 'menu-category-head';

      var iconWrap = document.createElement('span');
      iconWrap.className = 'menu-cat-icon';
      var icon = document.createElement('i');
      icon.setAttribute('data-lucide', CAT_ICONS[group.category] || 'utensils');
      iconWrap.appendChild(icon);

      var titles = document.createElement('div');
      titles.className = 'menu-category-titles';
      var h2 = document.createElement('h2');
      h2.className = 'menu-category-title';
      h2.textContent = categoryLabel(group.category);
      titles.appendChild(h2);
      var subText = categoryLabelOther(group.category);
      if (subText && subText !== h2.textContent) {
        var sub = document.createElement('span');
        sub.className = 'menu-category-sub';
        sub.textContent = subText;
        titles.appendChild(sub);
      }

      head.appendChild(iconWrap);
      head.appendChild(titles);
      section.appendChild(head);

      var ul = document.createElement('ul');
      ul.className = 'menu-list';

      group.items.forEach(function (item) {
        var li = document.createElement('li');
        li.className = 'menu-item';

        var nm = itemName(item);
        // long name + no price = an info line (e.g. the waffle flavors list)
        if (!item.price && nm.length > 30) li.className += ' menu-item-note';

        var name = document.createElement('span');
        name.className = 'menu-item-name';
        name.textContent = nm;   // textContent = auto-escaped

        li.appendChild(name);
        li.appendChild(priceNode(item.price || ''));
        ul.appendChild(li);
      });

      section.appendChild(ul);
      root.appendChild(section);
    });

    renderChips(lastGroups);

    // icons inside freshly-created cards
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      try { window.lucide.createIcons(); } catch (e) {}
    }
    setupReveal();
    setupSpy();
  }

  // Cards fade up as they scroll into view (skipped under ?noanim / reduced motion).
  function setupReveal() {
    if (document.documentElement.classList.contains('no-anim')) return;
    if (!('IntersectionObserver' in window)) return;
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); obs.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    var cards = document.querySelectorAll('.menu-category');
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.add('reveal');
      obs.observe(cards[i]);
    }
  }

  // Highlights the chip of the category currently in view.
  var spyObs = null;
  function setupSpy() {
    if (!('IntersectionObserver' in window)) return;
    if (spyObs) spyObs.disconnect();
    spyObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var links = document.querySelectorAll('#menu-chips .menu-chip');
        for (var i = 0; i < links.length; i++) {
          links[i].classList.toggle('active',
            links[i].getAttribute('href') === '#' + en.target.id);
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    var cards = document.querySelectorAll('.menu-category');
    for (var i = 0; i < cards.length; i++) spyObs.observe(cards[i]);
  }

  // Category anchor chips built from the rendered groups.
  function renderChips(groups) {
    var wrap = el('menu-chips');
    if (!wrap) return;
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);

    (groups || []).forEach(function (group) {
      if (!group || !group.items || !group.items.length) return;
      var a = document.createElement('a');
      a.className = 'menu-chip';
      a.href = '#cat-' + group.category;
      a.textContent = categoryLabel(group.category);
      wrap.appendChild(a);
    });
  }

  // ---- action buttons ----------------------------------------------
  function hide(node) { if (node) node.style.display = 'none'; }

  // Wire a set of element IDs to a static URL. Empty URL hides them.
  function wireStaticLink(ids, url) {
    ids.forEach(function (id) {
      var node = el(id);
      if (!node) return;
      if (!url) { hide(node); return; }
      if ('href' in node) {
        node.setAttribute('href', url);
        if (/^https?:/i.test(url)) {
          node.setAttribute('target', '_blank');
          node.setAttribute('rel', 'noopener');
        }
      } else {
        node.addEventListener('click', function () { window.open(url, '_blank', 'noopener'); });
      }
    });
  }

  function waLink() {
    var num = (CONFIG.WA_NUMBER || '').replace(/[^0-9]/g, '');
    var prefill = (currentLang === 'zh')
      ? '你好，爱心茶！我想订购：'
      : "Hi Love Tea Cafe! I'd like to order: ";
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(prefill);
  }

  function wireWhatsApp() {
    ['btn-wa', 'bar-wa'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      if (!CONFIG.WA_NUMBER) { hide(node); return; }
      // build fresh at click time so the language prefill is always current
      if ('href' in node) node.setAttribute('href', waLink()); // sensible default for long-press
      node.addEventListener('click', function (e) {
        var url = waLink();
        if ('href' in node) { node.setAttribute('href', url); return; } // anchor navigates itself
        if (e && e.preventDefault) e.preventDefault();
        window.open(url, '_blank', 'noopener');
      });
    });
  }

  function wireButtons() {
    wireWhatsApp();
    // tel: links
    ['btn-call', 'bar-call'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      if (!CONFIG.PHONE) { hide(node); return; }
      if ('href' in node) node.setAttribute('href', 'tel:' + CONFIG.PHONE);
      else node.addEventListener('click', function () { window.location.href = 'tel:' + CONFIG.PHONE; });
    });
    wireStaticLink(['btn-maps', 'bar-maps'], CONFIG.MAPS_URL);
    wireStaticLink(['btn-review'], CONFIG.REVIEW_URL);
    wireStaticLink(['btn-grab'], CONFIG.GRAB_URL);
    wireStaticLink(['btn-fb'], CONFIG.FB_URL);
  }

  // ---- hamburger / mobile menu -------------------------------------
  function wireHamburger() {
    var burger = el('hamburger');
    var menu = el('mobile-menu');
    if (!burger || !menu) return;
    burger.addEventListener('click', function () {
      menu.classList.toggle('open');
    });
    // tapping a link inside closes it
    menu.addEventListener('click', function (e) {
      var target = e.target;
      if (target && target.tagName === 'A') menu.classList.remove('open');
    });
  }

  // ---- language toggle ---------------------------------------------
  function wireLangToggle() {
    var toggle = el('lang-toggle');
    if (!toggle) return;
    toggle.addEventListener('click', function () {
      var next = (currentLang === 'en') ? 'zh' : 'en';
      try { window.localStorage.setItem('lt_lang', next); } catch (e) {}
      window.setLang(next);
    });
  }

  // ---- open-now chip -----------------------------------------------
  function minutesOf(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  function nowMinutesSG() {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Singapore', hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date());
      var hh = 0, mm = 0;
      parts.forEach(function (p) {
        if (p.type === 'hour') hh = parseInt(p.value, 10);
        if (p.type === 'minute') mm = parseInt(p.value, 10);
      });
      if (hh === 24) hh = 0;   // some engines emit "24" at midnight
      return hh * 60 + mm;
    } catch (e) {
      var d = new Date();
      return d.getHours() * 60 + d.getMinutes();
    }
  }

  function updateOpenChip() {
    var chip = el('open-chip');
    if (!chip) return;
    var open = minutesOf(CONFIG.HOURS && CONFIG.HOURS.open);
    var close = minutesOf(CONFIG.HOURS && CONFIG.HOURS.close);
    var now = nowMinutesSG();
    var isOpen;
    if (open == null || close == null) {
      isOpen = false;
    } else if (close > open) {
      isOpen = (now >= open && now < close);
    } else {
      // overnight span (close after midnight)
      isOpen = (now >= open || now < close);
    }
    var chipText = chip.querySelector('.open-chip-text');
    (chipText || chip).textContent = isOpen ? t('chip_open') : t('chip_closed');
    chip.classList.remove('open', 'closed');
    chip.classList.add(isOpen ? 'open' : 'closed');
  }

  // ---- boot ---------------------------------------------------------
  function init() {
    currentLang = readInitialLang();
    window.setLang(currentLang);

    wireLangToggle();
    wireButtons();
    wireHamburger();

    updateOpenChip();
    if (openChipTimer) clearInterval(openChipTimer);
    openChipTimer = setInterval(updateOpenChip, 60000);

    // load menu: paints from cache/fallback immediately, revalidates in background
    if (typeof window.loadMenu === 'function') {
      window.loadMenu(render);
    } else if (window.FALLBACK_MENU) {
      render(window.FALLBACK_MENU);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
