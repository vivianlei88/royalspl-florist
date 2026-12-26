// 共享 SSR 辅助模块（Pages Functions 相对导入）
export const SUPABASE_URL = 'https://gefqlrmozxbgfhxgngtg.supabase.co';
export const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZnFscm1venhiZ2ZoeGduZ3RnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyOTI0MDQsImV4cCI6MjEwMTg2ODQwNH0.oH0fI1xpKn6arQlpvznrXXMMWsD1ZxNazRP4LZeZ68Y';

export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function setMeta(html, attr, key, val) {
  const re = new RegExp(`(<meta[^>]*${attr}="${key}"[^>]*content=")[^"]*(")`, 'i');
  return html.replace(re, (m, p1, p2) => `${p1}${esc(val)}${p2}`);
}

// 替换已有 canonical 的 href；模板缺少 canonical 时在 </head> 前补一个自指标签
export function setCanonical(html, url) {
  const tagRe = /<link\b[^>]*\brel=["']canonical["'][^>]*>/i;
  if (tagRe.test(html)) {
    return html.replace(tagRe, (tag) => {
      if (/\bhref=/i.test(tag)) {
        return tag.replace(/\bhref=["'][^"']*["']/i, `href="${url}"`);
      }
      return tag.replace(/\s*\/?>$/, ` href="${url}">`);
    });
  }
  return html.replace(/<\/head>/i, `    <link rel="canonical" href="${url}">\n</head>`);
}

// 替换指定 hreflang 的 alternate 标签 href；模板缺少该标签时在 </head> 前补一个
export function setHreflang(html, hreflang, href) {
  const tagRe = /<link\b[^>]*>/gi;
  let found = false;
  html = html.replace(tagRe, (tag) => {
    if (!/\brel=["']alternate["']/i.test(tag)) return tag;
    if (!new RegExp(`\\bhreflang=["']${hreflang}["']`, 'i').test(tag)) return tag;
    found = true;
    if (/\bhref=/i.test(tag)) {
      return tag.replace(/\bhref=["'][^"']*["']/i, `href="${href}"`);
    }
    return tag.replace(/\s*\/?>$/, ` href="${href}">`);
  });
  if (!found) {
    const link = `    <link rel="alternate" hreflang="${hreflang}" href="${href}">\n`;
    html = html.replace(/<\/head>/i, `${link}</head>`);
  }
  return html;
}

// 删除指定 hreflang 的 alternate 标签（例如博客尚无英文版时移除 en）
export function removeHreflang(html, hreflang) {
  const tagRe = /<link\b[^>]*>/gi;
  return html.replace(tagRe, (tag) => {
    if (!/\brel=["']alternate["']/i.test(tag)) return tag;
    if (!new RegExp(`\\bhreflang=["']${hreflang}["']`, 'i').test(tag)) return tag;
    return '';
  });
}

// 统一输出 zh-HK / en / x-default 三组交替链接；hasEn=false 时移除 en
export function applyHreflangSet(html, { zh, en, xDefault, hasEn = true }) {
  html = setHreflang(html, 'zh-HK', zh);
  html = setHreflang(html, 'x-default', xDefault || zh);
  if (hasEn && en) {
    html = setHreflang(html, 'en', en);
  } else {
    html = removeHreflang(html, 'en');
  }
  return html;
}

// 读取后台 seo_overrides（表内键形如 index.html / en/contact.html）
export async function fetchSeoOverride(pageKey) {
  try {
    const url = `${SUPABASE_URL}/rest/v1/seo_overrides?page_url=eq.${encodeURIComponent(pageKey)}&select=title,description`;
    const res = await fetch(url, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
    const data = await res.json();
    return Array.isArray(data) && data.length ? data[0] : null;
  } catch { return null; }
}

// 把后台覆盖的 title/description 注入静态 HTML 骨架
export function applySeoOverride(html, seo) {
  if (!seo) return html;
  if (seo.title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(seo.title)}</title>`);
  }
  if (seo.description) html = setMeta(html, 'name', 'description', seo.description);
  return html;
}

// 英文站标签 slug ↔ 中文（与 js/tag-slug.js 对齐）
const TAG_SLUG = {
  '戀愛': 'romance', '生日': 'birthday', '情人節': 'valentines-day', '母親節': 'mothers-day',
  '中秋節': 'mid-autumn-festival', '畢業季': 'graduation', '聖誕節': 'christmas',
  '婚禮': 'wedding', '紀念日': 'anniversary', '探病': 'get-well', '開張': 'grand-opening',
  '喬遷': 'housewarming', '商務送禮': 'business-gifting', '企業周年': 'corporate-anniversary',
  '裝飾擺設': 'decorative-display', '求婚': 'proposal', '空間設計': 'space-design',
  '玫瑰': 'rose', '鬱金香': 'tulip', '芍藥': 'peony', '百合': 'lily', '康乃馨': 'carnation',
  '向日葵': 'sunflower', '滿天星': 'babys-breath', '蘭花': 'orchid', '牡丹': 'tree-peony',
  '進口鮮花': 'imported-flowers', '蝴蝶蘭': 'phalaenopsis', '尤加利葉': 'eucalyptus',
  '飛燕草': 'delphinium', '洋桔梗': 'lisianthus', '繡球花': 'hydrangea', '乒乓': 'ping-pong',
  '進口千代': 'imported-senryo', '進口蝴蝶蘭': 'imported-phalaenopsis', '配草': 'greenery',
  '鳶尾花': 'iris', '蕾絲花': 'queen-annes-lace', '乾花': 'dried-flowers', '洋牡丹': 'ranunculus',
  '奧斯汀玫瑰': 'austin-rose', '小菊': 'mum',
  '全球配送': 'global-delivery', '即日鮮花': 'same-day-flowers'
};
const SLUG_TAG = {};
Object.keys(TAG_SLUG).forEach(zh => { SLUG_TAG[TAG_SLUG[zh]] = zh; });

function slugToText(slug) {
  return String(slug).replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// 生成分类/标签筛选结果页的专属 title/description（复刻前端 updateDynamicSeo）
export function buildFilterSeo({ category, tag, lang, cats }) {
  const isEn = lang === 'en';

  if (category) {
    const cat = cats.find(c => String(c.id) === String(category)) || cats.find(c => c.name_zh === category);
    if (cat) {
      const name = isEn ? (cat.name_en || cat.name_zh) : cat.name_zh;
      const descRaw = isEn ? (cat.description_en || cat.description || '') : (cat.description || '');
      const title = isEn
        ? `${name} | Hong Kong Florist | RoyalSpl Flower Delivery`
        : `${name}｜香港花店鮮花速遞｜RoyalSpl Florist`;
      let desc = descRaw ? descRaw.substring(0, 150) : (isEn
        ? `Shop ${name} bouquets at RoyalSpl, Hong Kong premium florist. Fresh flowers with fast delivery across HK - ideal for birthdays, Valentine's Day and anniversaries.`
        : `瀏覽 ${name} 花藝系列，香港花店 RoyalSpl Florist 提供新鮮花材與全港鮮花速遞，生日、情人節、紀念日送禮首選。`);
      return { title, description: desc };
    }
    const title = isEn
      ? `${category} | Hong Kong Florist | RoyalSpl Flower Delivery`
      : `${category}｜香港花店鮮花速遞｜RoyalSpl Florist`;
    const desc = isEn
      ? `Shop ${category} bouquets at RoyalSpl, Hong Kong premium florist. Fresh flowers with fast delivery across HK.`
      : `瀏覽 ${category} 花藝系列，香港花店 RoyalSpl Florist 新鮮花材與全港鮮花速遞。`;
    return { title, description: desc };
  }

  if (tag) {
    const zh = SLUG_TAG[tag] || tag;
    const display = isEn ? (Object.values(TAG_SLUG).includes(tag) ? slugToText(tag) : zh) : zh;
    const title = isEn
      ? `${display} Flowers | Hong Kong Florist | RoyalSpl Delivery`
      : `${display} 花束｜香港花店鮮花速遞｜RoyalSpl Florist`;
    const desc = isEn
      ? `Shop ${display} flowers at RoyalSpl, Hong Kong florist. Fresh, handcrafted bouquets delivered across HK.`
      : `瀏覽 ${display} 花束系列，香港花店 RoyalSpl Florist 新鮮直送全港，生日、情人節、節日送禮首選。`;
    return { title, description: desc };
  }

  return null;
}

// 把筛选页专属 SEO 写入静态 HTML 骨架
export function applyFilterSeo(html, seo) {
  if (!seo) return html;
  if (seo.title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(seo.title)}</title>`);
    html = setMeta(html, 'property', 'og:title', seo.title);
    html = setMeta(html, 'name', 'twitter:title', seo.title);
  }
  if (seo.description) {
    html = setMeta(html, 'name', 'description', seo.description);
    html = setMeta(html, 'property', 'og:description', seo.description);
    html = setMeta(html, 'name', 'twitter:description', seo.description);
  }
  return html;
}

export async function fetchActiveProducts(filters = {}) {
  const select = 'id,name_zh,name_en,price,sale_price,images,image_url,stock,is_preorder,tags,category_ids,categories,category_id,category,emoji,description,description_en,slug';
  const url = `${SUPABASE_URL}/rest/v1/products?is_active=eq.true&select=${select}&order=id.desc`;
  const res = await fetch(url, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
  let products = await res.json();
  if (!Array.isArray(products)) return [];

  if (filters.tag) {
    products = products.filter(p => p.tags && p.tags.indexOf(filters.tag) > -1);
  }
  if (filters.category) {
    const cat = filters.category;
    const catId = /^\d+$/.test(cat) ? parseInt(cat, 10) : null;
    products = products.filter(p =>
      (catId && Array.isArray(p.category_ids) && p.category_ids.indexOf(catId) > -1) ||
      (p.category_id === catId) ||
      (p.categories && p.categories.indexOf(cat) > -1) ||
      (p.category && p.category.indexOf(cat) > -1)
    );
  }
  if (filters.q) {
    const kw = filters.q.toLowerCase();
    products = products.filter(p =>
      (p.name_zh && p.name_zh.indexOf(filters.q) > -1) ||
      (p.name_en && p.name_en.toLowerCase().indexOf(kw) > -1) ||
      (p.tags && p.tags.some(t => t.indexOf(filters.q) > -1))
    );
  }
  return products;
}

export function productImage(p) {
  if (p.images && Array.isArray(p.images) && p.images.length > 0) return p.images[0];
  return p.image_url || '';
}

function statusOf(p) {
  return p.stock === '現貨' || p.is_preorder === false ? 'in-stock' : 'pre-order';
}

export function buildCardZh(p) {
  const img = productImage(p);
  const cls = statusOf(p);
  const stockText = p.stock === '現貨' ? '現貨' : '預訂';
  const tags = (p.tags || []).join(',');
  let h = `<a href="product-detail?id=${p.id}" class="product-card" data-tags="${esc(tags)}">`;
  if (img) h += `<div class="product-card-img"><img src="${esc(img)}" alt="${esc(p.name_zh || p.name_en || '')}" loading="lazy"></div>`;
  else h += `<div class="product-emoji">${esc(p.emoji || '')}</div>`;
  h += `<div class="product-status ${cls}">${stockText}</div>`;
  if (p.name_en) h += `<p class="product-name-en">${esc(p.name_en)}</p>`;
  h += `<h3 class="product-name">${esc(p.name_zh || p.name_en || '')}</h3>`;
  h += `<p class="product-price">HK$${p.price}</p></a>`;
  return h;
}

export function buildCardEn(p) {
  const img = productImage(p);
  const cls = statusOf(p);
  const stockText = p.stock === '現貨' ? 'In Stock' : 'Pre-order';
  const tags = (p.tags || []).join(',');
  let h = `<a href="product-detail?id=${p.id}" class="product-card" data-tags="${esc(tags)}">`;
  if (img) h += `<div class="product-card-img"><img src="${esc(img)}" alt="${esc(p.name_en || p.name_zh || '')}" loading="lazy"></div>`;
  else h += `<div class="product-emoji">${esc(p.emoji || '')}</div>`;
  h += `<div class="product-status ${cls}">${stockText}</div>`;
  h += `<h3 class="product-name">${esc(p.name_en || p.name_zh || '')}</h3>`;
  h += `<p class="product-price">HK$${p.price}</p></a>`;
  return h;
}

// 按 div 深度配平，定位 id 对应的最外层 <div>；返回开标签结束位置与闭合标签起始位置
function locateDivContainer(html, id) {
  const openRe = new RegExp(`<div[^>]*id="${id}"[^>]*>`);
  const m = openRe.exec(html);
  if (!m) return null;
  const openEnd = m.index + m[0].length;
  const tagRe = /<\/?div\b[^>]*>/g;
  tagRe.lastIndex = openEnd;
  let depth = 1, closeStart = -1, t;
  while ((t = tagRe.exec(html)) !== null) {
    depth += t[0][1] === '/' ? -1 : 1;
    if (depth === 0) { closeStart = t.index; break; }
  }
  if (closeStart < 0) return null;
  return { openEnd, closeStart };
}

// 注入商品卡到 #gridId，替换占位内容（保留外层开/闭标签）
export function injectGrid(html, gridId, cardsHtml) {
  const loc = locateDivContainer(html, gridId);
  if (!loc) return html;
  return html.slice(0, loc.openEnd) + `\n${cardsHtml}\n` + html.slice(loc.closeStart);
}

export async function fetchCategories() {
  const url = `${SUPABASE_URL}/rest/v1/categories?is_active=eq.true&select=id,name_zh,name_en,image_url,description,description_en,sort_order&order=sort_order.asc`;
  const res = await fetch(url, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
  const cats = await res.json();
  return Array.isArray(cats) ? cats : [];
}

export function buildCatCardZh(cat) {
  const img = cat.image_url || '';
  const imgHtml = img
    ? `<div class="category-card-img-wrap"><img src="${esc(img)}" alt="${esc(cat.name_zh)}" loading="lazy"></div>`
    : `<div class="category-card-img-wrap" style="display:flex;align-items:center;justify-content:center;"></div>`;
  const href = `/products?category=${cat.id}`;
  let h = `<a href="${href}" class="category-card">${imgHtml}<div class="category-card-text">`;
  if (cat.name_en) h += `<p class="category-card-en">${esc(cat.name_en)}</p>`;
  h += `<h3 class="category-card-zh">${esc(cat.name_zh)}</h3>`;
  if (cat.description) h += `<p class="category-card-desc">${esc(cat.description)}</p>`;
  h += `</div></a>`;
  return h;
}

export function buildCatCardEn(cat) {
  const img = cat.image_url || '';
  const imgHtml = img
    ? `<div class="category-card-img-wrap"><img src="${esc(img)}" alt="${esc(cat.name_en || cat.name_zh)}" loading="lazy"></div>`
    : `<div class="category-card-img-wrap" style="display:flex;align-items:center;justify-content:center;"></div>`;
  const href = `/en/products?category=${cat.id}`;
  let h = `<a href="${href}" class="category-card">${imgHtml}<div class="category-card-text">`;
  if (cat.name_en) h += `<p class="category-card-en">${esc(cat.name_en)}</p>`;
  h += `<h3 class="category-card-zh">${esc(cat.name_en || cat.name_zh)}</h3>`;
  if (cat.description_en) h += `<p class="category-card-desc">${esc(cat.description_en)}</p>`;
  h += `</div></a>`;
  return h;
}

// 规范化站内链接：去掉 .html 后缀、相对路径补前导 /；英文站给中文根路径加 /en 前缀；外部链接原样保留
export function normalizeSiteLink(link, lang = 'zh') {
  if (!link || typeof link !== 'string') return link;
  const raw = link.trim();
  if (!raw) return raw;
  if (/^(mailto:|tel:|#)/i.test(raw)) return raw;
  let path, query = '', hash = '';
  if (/^(https?:)?\/\//i.test(raw)) {
    let u;
    try { u = new URL(raw, 'https://www.royalspl.shop'); } catch { return raw; }
    if (u.hostname !== 'www.royalspl.shop' && u.hostname !== 'royalspl.shop') return raw;
    path = u.pathname; query = u.search; hash = u.hash;
  } else {
    let rest = raw;
    const hi = rest.indexOf('#');
    if (hi >= 0) { hash = rest.slice(hi); rest = rest.slice(0, hi); }
    const qi = rest.indexOf('?');
    if (qi >= 0) { query = rest.slice(qi); rest = rest.slice(0, qi); }
    path = rest;
  }
  path = path.replace(/\.html$/i, '');
  if (!path.startsWith('/')) path = '/' + path;
  if (lang === 'en' && path !== '/en' && !path.startsWith('/en/')) {
    if (/^\/(products|product-detail|blog|blog-detail|categories|about|contact|faq|delivery|privacy|cart|checkout|login|account|orders|order-detail|order-success|payment|buynow|search|)$/i.test(path)) {
      path = '/en' + path;
    }
  }
  return path + query + hash;
}

// ---- 首页：臻選系列卡片 ----
export async function fetchCollectionCards() {
  const url = `${SUPABASE_URL}/rest/v1/collection_cards?is_active=eq.true&select=id,title_zh,title_en,image_url,link_url,sort_order&order=sort_order.asc`;
  const res = await fetch(url, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
  const cards = await res.json();
  return Array.isArray(cards) ? cards : [];
}

export function buildCollectionCardZh(card, idx) {
  const img = card.image_url || '';
  const imgHtml = img
    ? `<div class="collection-card-img-wrap"><img src="${esc(img)}" alt="${esc(card.title_zh || card.title_en || '花藝系列')}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;"></div>`
    : `<div class="collection-card-img-wrap" style="background:#F3EFEA;display:flex;align-items:center;justify-content:center;"></div>`;
  const link = normalizeSiteLink(card.link_url || `/products?category=${encodeURIComponent(card.title_zh || '')}`, 'zh');
  let h = `<a href="${esc(link)}" class="collection-card collection-card-${idx + 1}">${imgHtml}<div class="collection-card-text">`;
  if (card.title_en) h += `<p class="en">${esc(card.title_en)}</p>`;
  h += `<h3 class="zh">${esc(card.title_zh || '')}</h3>`;
  h += `</div></a>`;
  return h;
}

export function buildCollectionCardEn(card, idx) {
  const img = card.image_url || '';
  const imgHtml = img
    ? `<div class="collection-card-img-wrap"><img src="${esc(img)}" alt="${esc(card.title_en || card.title_zh || 'Collection')}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;"></div>`
    : `<div class="collection-card-img-wrap" style="background:#F3EFEA;display:flex;align-items:center;justify-content:center;"></div>`;
  const link = normalizeSiteLink(card.link_url || `/en/products?category=${encodeURIComponent(card.title_en || '')}`, 'en');
  let h = `<a href="${esc(link)}" class="collection-card collection-card-${idx + 1}">${imgHtml}<div class="collection-card-text">`;
  if (card.title_en) h += `<p class="en">${esc(card.title_en)}</p>`;
  h += `<h3 class="zh">${esc(card.title_en || card.title_zh || '')}</h3>`;
  h += `</div></a>`;
  return h;
}

// ---- 首页：精選花藝（featured_products 关联 products，最多 6 款）----
export async function fetchFeaturedProducts() {
  const fpRes = await fetch(`${SUPABASE_URL}/rest/v1/featured_products?is_active=eq.true&select=product_id,sort_order&order=sort_order.asc`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const fp = await fpRes.json();
  let ids = Array.isArray(fp) ? fp.map(f => f.product_id).filter(Boolean) : [];
  if (ids.length === 0) {
    // fallback：最新 6 款
    const fb = await fetchActiveProducts({});
    return fb.slice(0, 6);
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?is_active=eq.true&select=id,name_zh,name_en,price,images,image_url,stock,is_preorder,tags,emoji&order=id.desc`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const all = await res.json();
  const map = {};
  (Array.isArray(all) ? all : []).forEach(p => { map[p.id] = p; });
  const ordered = ids.map(id => map[id]).filter(Boolean);
  return ordered.slice(0, 6);
}

function featuredCard(p, lang) {
  const img = productImage(p);
  const name = lang === 'en' ? (p.name_en || p.name_zh || '') : (p.name_zh || p.name_en || '');
  let h = `<a href="product-detail?id=${p.id}" class="product-card">`;
  if (img) h += `<div class="product-card-img"><img src="${esc(img)}" alt="${esc(name)}" loading="lazy"></div>`;
  else h += `<div class="product-emoji">${esc(p.emoji || '')}</div>`;
  h += `<div class="product-card-info">`;
  if (lang === 'zh' && p.name_en) h += `<p class="product-name-en">${esc(p.name_en)}</p>`;
  h += `<h3 class="product-name">${esc(name)}</h3>`;
  h += `<p class="product-price">HK$${p.price}</p></div></a>`;
  return h;
}

export function buildFeaturedCardZh(p) { return featuredCard(p, 'zh'); }
export function buildFeaturedCardEn(p) { return featuredCard(p, 'en'); }

export function injectCount(html, countId, text) {
  const re = new RegExp(`(<span[^>]*id="${countId}"[^>]*>)[\\s\\S]*?(</span>)`);
  return html.replace(re, (m, g1, g2) => `${g1}${esc(text)}${g2}`);
}

// 重建 ItemList JSON-LD，返回新 HTML
export function injectItemList(html, items) {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let m;
  let out = html;
  let replaced = false;
  while ((m = re.exec(html)) !== null) {
    let parsed;
    try { parsed = JSON.parse(m[1]); } catch (e) { continue; }
    if (parsed['@type'] === 'ItemList' && !replaced) {
      parsed.itemListElement = items;
      const block = `<script type="application/ld+json">\n${JSON.stringify(parsed, null, 2)}\n</script>`;
      out = out.replace(m[0], () => block);
      replaced = true;
    }
  }
  return out;
}

export function itemListItems(products, lang) {
  const base = lang === 'en' ? 'https://www.royalspl.shop/en/product-detail?id=' : 'https://www.royalspl.shop/product-detail?id=';
  return products.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: lang === 'en' ? (p.name_en || p.name_zh || '') : (p.name_zh || p.name_en || ''),
    url: base + p.id
  }));
}

// ---- 详情页：加购配件（linked_addons 二级商品）----
export async function fetchAddonProducts(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const inIds = ids.filter(x => x != null).join(',');
  if (!inIds) return [];
  const select = 'id,name_zh,name_en,price,images,image_url,emoji,specs_flowers,specs_origin,specs_size,description,description_en,slug';
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?id=in.(${inIds})&select=${select}&is_active=eq.true`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  return Array.isArray(arr) ? arr : [];
}

// ---- 详情页：推荐商品（同分类/标签/价格相近打分，取前 4）----
function scoreRecommend(p, cur) {
  let score = 0;
  const sameCat = Array.isArray(p.category_ids) && Array.isArray(cur.category_ids)
    && p.category_ids.some(id => cur.category_ids.indexOf(id) > -1);
  if (sameCat) score += 4;
  if (Array.isArray(p.tags) && Array.isArray(cur.tags)) {
    score += p.tags.filter(t => cur.tags.indexOf(t) > -1).length * 2;
  }
  const pPrice = parseFloat(p.price) || 0, cPrice = parseFloat(cur.price) || 0;
  if (cPrice > 0 && pPrice > 0) {
    const diff = Math.abs(pPrice - cPrice) / cPrice;
    if (diff <= 0.2) score += 3; else if (diff <= 0.4) score += 1.5;
  }
  return score;
}

export async function fetchRecommendProducts(cur, limit = 4) {
  const all = await fetchActiveProducts({});
  const scored = all
    .filter(p => p.id !== cur.id)
    .map(p => ({ p, s: scoreRecommend(p, cur) }))
    .sort((a, b) => b.s - a.s);
  return scored.slice(0, limit).map(x => x.p);
}

// 配件卡片（二级商品，含图/名/价，链接详情页）
export function buildAddonsHtml(addons, lang) {
  if (!addons || addons.length === 0) return '';
  const zh = lang !== 'en';
  const label = zh ? '精選加購配件' : 'Featured Add-ons';
  let h = `<div class="addon-section"><p class="addon-label">${esc(label)}</p><div id="addonList">`;
  addons.forEach(a => {
    const img = productImage(a);
    const name = zh ? (a.name_zh || a.name_en || '') : (a.name_en || a.name_zh || '');
    const imgHtml = img
      ? `<img src="${esc(img)}" alt="${esc(name)}" loading="lazy" style="width:40px;height:40px;object-fit:cover;border-radius:5px;">`
      : `<span class="addon-emoji">${esc(a.emoji || '')}</span>`;
    const btn = zh ? '詳情' : 'Details';
    h += `<label class="addon-item"><input type="checkbox" class="addon-checkbox" data-id="${a.id}" data-price="${a.price}">`
      + `${imgHtml}<div class="addon-info"><p class="addon-name">${esc(name)}</p><p class="addon-price">+HK$${a.price}</p></div>`
      + `<a href="product-detail?id=${a.id}" class="addon-detail-btn" style="text-decoration:none;">${esc(btn)}</a></label>`;
  });
  h += '</div></div>';
  return h;
}

// 推荐商品网格
export function buildRecommendHtml(list, lang) {
  if (!list || list.length === 0) return '';
  const zh = lang !== 'en';
  const title = zh ? '你可能也喜歡' : 'You May Also Like';
  let h = `<div class="recommend-section"><div class="recommend-title">${esc(title)}</div><div class="recommend-grid" id="recommendGrid">`;
  list.forEach(p => {
    const img = productImage(p);
    const nameEn = p.name_en || '';
    const nameZh = zh ? (p.name_zh || p.name_en || '') : (p.name_en || p.name_zh || '');
    const imgHtml = img
      ? `<img src="${esc(img)}" alt="${esc(nameZh)}" loading="lazy">`
      : `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:40px;"></div>`;
    h += `<a href="product-detail?id=${p.id}" class="recommend-card">`
      + `<div class="recommend-card-img">${imgHtml}</div>`
      + (nameEn ? `<div class="recommend-card-name-en">${esc(nameEn)}</div>` : '')
      + `<div class="recommend-card-name">${esc(nameZh)}</div>`
      + `<div class="recommend-card-price">HK$${p.price}</div></a>`;
  });
  h += '</div></div>';
  return h;
}

// 配送/退货/护理折叠区骨架（完整长文案由前端 hydrate 填充，此处供爬虫识别区块与政策要点）
// 详情页政策长文：退货政策 / 配送运费表 / 花材护理（边缘读取，供爬虫静态可见）
export async function fetchDetailPolicy(lang) {
  const zh = lang !== 'en';
  const [returnRaw, zones, careRaw] = await Promise.all([
    fetchSetting(zh ? 'returns_content' : 'returns_content_en'),
    fetchShippingZones(),
    fetch(`${SUPABASE_URL}/rest/v1/flower_care?is_published=eq.true&select=content&limit=1`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
    }).then(r => r.json()).then(arr => (Array.isArray(arr) && arr[0] && arr[0].content) ? arr[0].content : null).catch(() => null)
  ]);
  return { returnRaw, zones, careRaw };
}

// 退货政策：纯文本问答，问句加粗标题，复刻前端 renderReturnPolicyText
function renderReturnText(raw, zh) {
  const txt = String(raw || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
  const paras = txt.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (!paras.length) return zh ? '<p>暫無內容</p>' : '<p>No content yet</p>';
  return paras.map(p => /[？?]$/.test(p)
    ? `<p style="margin:12px 0 4px;font-size:14px;font-weight:600;line-height:1.6;">${esc(p)}</p>`
    : `<p style="margin:0 0 8px;font-size:14px;line-height:1.9;">${esc(p)}</p>`).join('');
}

// 配送折叠：本地配送 + 全球尺寸说明 + 运费表（复刻前端 loadDeliveryRulesContent）
function buildDeliveryFoldout(zones, lang) {
  const zh = lang !== 'en';
  const zoneMap = { '亞洲': 'Asia', '北美洲': 'North America', '中東': 'Middle East', '大洋洲': 'Oceania', '歐洲': 'Europe', '其他': 'Other Regions' };
  const list = Array.isArray(zones) && zones.length ? zones : null;
  let rows = '';
  if (list) {
    rows = list.map(z => {
      const f = z.fees || {};
      const zn = zh ? z.zone : (zoneMap[z.zone] || z.zone);
      return `<tr><td>${esc(zn)}</td><td>HK$${f.standard || 0}</td><td>HK$${f.medium || 0}</td><td>HK$${f.large || 0}</td><td>HK$${f.xl || 0}</td></tr>`;
    }).join('');
  }
  const head = zh ? ['地區', 'S 碼', 'M 碼', 'L 碼', 'XL 碼'] : ['Region', 'S', 'M', 'L', 'XL'];
  const table = rows ? `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:8px 0;"><tr style="background:#f7f1e8;">${head.map(h => `<th style="padding:6px;border:1px solid #e5dccb;">${esc(h)}</th>`).join('')}</tr>${rows}</table>` : '';
  const body = zh
    ? '<h4 style="margin:4px 0 6px;font-size:14px;">香港本地配送</h4>'
      + '<ul style="margin:0 0 12px 18px;font-size:14px;line-height:1.9;">'
      + '<li>派送時間：每天 10:00–18:00，專人速遞配送</li>'
      + '<li>訂單滿 HK$600：港島／九龍／新界市區免費送貨（全日時段 10:00–18:00，不指定時間）</li>'
      + '<li>離島地區：另收 HK$300 附加費</li>'
      + '<li>即日／緊急送貨及指定送貨時段：另收附加費（以結賬頁顯示為準）</li>'
      + '<li>鮮花鑑賞期約 5–7 天，實際視環境、氣候、溫度而定</li></ul>'
      + '<h4 style="margin:4px 0 6px;font-size:14px;">全球配送（乾花／永生花）</h4>'
      + '<p style="margin:0 0 6px;font-size:14px;line-height:1.8;">標示「全球配送」的商品可寄送至全球多個國家及地區。快遞運費按商品<b>尺寸</b>（S 碼／M 碼／L 碼／XL 碼）<b>及重量</b>與目的地地區計算：</p>'
      + '<p style="margin:0 0 6px;font-size:14px;line-height:1.8;"><b>尺寸以花藝整體高度計算（含花材延伸）：</b></p>'
      + '<ul style="margin:0 0 12px 18px;font-size:14px;line-height:1.9;">'
      + '<li>小件 S：高度 ≤ 50cm（最長 50cm）</li><li>中件 M：高度 50–80cm（最長 80cm）</li>'
      + '<li>大件 L：高度 80–120cm（最長 120cm）</li><li>加大件 XL：高度 120–160cm（最長 160cm）</li></ul>'
      + table
      + '<p style="margin:10px 0 6px;font-size:14px;line-height:1.8;background:#f7f1e8;border:1px solid #e5dccb;border-radius:6px;padding:10px 12px;"><b>全球免運</b>：全球配送訂單買滿 <b>US$1,000（HK$7,800）</b>即免運費，適用於所有地區。</p>'
      + '<p style="margin:0 0 6px;font-size:14px;line-height:1.8;">國際快遞預計 <b>7–14 個工作天</b>送達（實際以目的地海關及物流為準）。</p>'
      + '<p style="margin:0;font-size:14px;line-height:1.8;">全球訂單僅支援 <b>信用卡／Apple Pay／Google Pay</b> 付款，不設現金或 FPS。結賬時選擇國家／地區即自動計算運費。</p>'
      + '<p style="margin:10px 0 0;"><a href="/delivery" style="color:#1A1A1A;text-decoration:underline;font-weight:600;">詳見完整配送規則 →</a></p>'
    : '<h4 style="margin:4px 0 6px;font-size:14px;">Hong Kong Local Delivery</h4>'
      + '<ul style="margin:0 0 12px 18px;font-size:14px;line-height:1.9;">'
      + '<li>Delivery hours: every day 10:00–18:00, courier delivery</li>'
      + '<li>Free delivery on orders over HK$600 (HK Island / Kowloon / New Territories urban areas, all-day slot 10:00–18:00, no specific time)</li>'
      + '<li>Outlying islands: HK$300 surcharge</li>'
      + '<li>Same-day / urgent delivery &amp; time slots: additional charge (as shown at checkout)</li>'
      + '<li>Fresh flowers last approx. 5–7 days depending on environment</li></ul>'
      + '<h4 style="margin:4px 0 6px;font-size:14px;">Worldwide Delivery (Dried &amp; Preserved Flowers)</h4>'
      + '<p style="margin:0 0 6px;font-size:14px;line-height:1.8;">Items marked "Global Delivery" ship worldwide. Shipping is charged by package <b>size</b> (S / M / L / XL) <b>and weight</b> plus destination region:</p>'
      + '<p style="margin:0 0 6px;font-size:14px;line-height:1.8;"><b>Size is based on the overall height of the arrangement (including extending stems):</b></p>'
      + '<ul style="margin:0 0 12px 18px;font-size:14px;line-height:1.9;">'
      + '<li>Size S: height ≤ 50cm (max 50cm)</li><li>Size M: height 50–80cm (max 80cm)</li>'
      + '<li>Size L: height 80–120cm (max 120cm)</li><li>Size XL: height 120–160cm (max 160cm)</li></ul>'
      + table
      + '<p style="margin:10px 0 6px;font-size:14px;line-height:1.8;background:#f7f1e8;border:1px solid #e5dccb;border-radius:6px;padding:10px 12px;"><b>Free Worldwide Shipping</b>: Free shipping on global orders over <b>US$1,000 (HK$7,800)</b>, applicable to all regions.</p>'
      + '<p style="margin:0 0 6px;font-size:14px;line-height:1.8;">International courier: estimated <b>7–14 business days</b> (subject to destination customs &amp; logistics).</p>'
      + '<p style="margin:0;font-size:14px;line-height:1.8;">International orders support <b>Credit Card / Apple Pay / Google Pay</b> only. Select your country at checkout for the fee.</p>'
      + '<p style="margin:10px 0 0;"><a href="/en/delivery" style="color:#1A1A1A;text-decoration:underline;font-weight:600;">View full delivery policy →</a></p>';
  return body;
}

function buildCareFoldout(careRaw, lang) {
  const zh = lang !== 'en';
  if (careRaw && String(careRaw).trim()) return parseMarkdown(careRaw);
  return zh ? '每日更換清水、斜剪花腳 45 度、避免陽光直射、定期清除枯萎花瓣。'
    : 'Change water daily, trim stems at 45 degrees, avoid direct sunlight, and remove wilted petals regularly.';
}

function buildFoldouts(lang, policy = {}) {
  const zh = lang !== 'en';
  const ship = zh ? { h: '配送規則' } : { h: 'Delivery Policy' };
  const ret = zh ? { h: '退換貨政策' } : { h: 'Return & Refund Policy' };
  const care = zh ? { h: '花材護理知識' } : { h: 'Flower Care Tips' };
  const fold = (f, inner) => `<div class="seo-collapsible"><div class="seo-header" onclick="toggleSeo(this)">${esc(f.h)} <span>+<\/span></div><div class="seo-content">${inner}</div></div>`;
  const shipBody = buildDeliveryFoldout(policy.zones, lang);
  const retBody = renderReturnText(policy.returnRaw, zh);
  const careBody = buildCareFoldout(policy.careRaw, lang);
  return `<div class="detail-seo-section" style="margin-top:30px;">${fold(ship, shipBody)}${fold(ret, retBody)}${fold(care, careBody)}</div>`;
}

// 详情页正文 SSR：画廊 + 名称/价格/库存/描述/香氛/规格矩阵
export function buildDetailBody(p, lang, extras = {}) {
  const zh = lang === 'zh';
  const addons = extras.addons || [];
  const recommend = extras.recommend || [];
  const name = zh ? (p.name_zh || p.name_en || '') : (p.name_en || p.name_zh || '');
  const nameEn = p.name_en || '';
  const desc = zh ? (p.description || '') : (p.description_en || p.description || '');
  const flowers = zh ? (p.specs_flowers || 'N/A') : (p.specs_flowers_en || p.specs_flowers || 'N/A');
  const origin = zh ? (p.specs_origin || 'N/A') : (p.specs_origin_en || p.specs_origin || 'N/A');
  const size = zh ? (p.specs_size || 'N/A') : (p.specs_size_en || p.specs_size || 'N/A');
  const scent = zh ? (p.scent_notes || []) : (p.scent_notes_en || p.scent_notes || []);
  const isPre = p.stock === '預訂' || p.is_preorder === true;
  const stockCls = isPre ? 'status-pre-order' : 'status-in-stock';
  const stockText = zh
    ? (isPre ? '預訂 ' + (p.delivery_days || 3) + ' 天' : '現貨')
    : (isPre ? 'Pre-order, ' + (p.delivery_days || 3) + ' days' : 'In Stock');
  const imgs = (p.images && p.images.length > 0) ? p.images : (p.image_url ? [p.image_url] : []);

  let gallery = '';
  if (imgs.length > 0) {
    gallery += '<div class="detail-gallery">';
    gallery += `<div class="detail-main-image"><img src="${esc(imgs[0])}" alt="${esc(name)}" style="width:100%;height:100%;object-fit:cover;"></div>`;
    if (imgs.length > 1) {
      gallery += '<div class="detail-thumbs">';
      imgs.forEach((u, ti) => {
        gallery += `<div class="thumb-item${ti === 0 ? ' active' : ''}"><img src="${esc(u)}" alt="${esc(name)} ${ti + 1}" loading="lazy"></div>`;
      });
      gallery += '</div>';
    }
    gallery += '</div>';
  } else {
    gallery = `<div class="detail-image-area"><span class="detail-emoji">${esc(p.emoji || '')}</span></div>`;
  }

  let scentHtml = '';
  if (scent.length > 0) {
    scentHtml = '<div class="scent-notes"><p class="scent-label">' + (zh ? 'SCENT NOTES 香氣筆記' : 'SCENT NOTES') + '</p><div class="scent-pills">';
    scent.forEach(s => { scentHtml += `<span class="scent-pill">${esc(s)}</span>`; });
    scentHtml += '</div></div>';
  }

  const specsRows = [
    [zh ? '花材' : 'Flowers', flowers],
    [zh ? '產地' : 'Origin', origin],
    [zh ? '規格' : 'Specifications', size]
  ].map(([k, v]) => `<div class="spec-row"><span class="spec-label">${esc(k)}</span><span class="spec-value">${esc(v)}</span></div>`).join('');

  let html = '<div class="detail-container" id="detailContainer">';
  html += `<div class="detail-left-col">${gallery}</div>`;
  html += '<div class="detail-info-area">';
  if (nameEn) html += `<p class="detail-subtitle-en">${esc(nameEn)}</p>`;
  html += `<h1 class="detail-title-zh">${esc(name)}</h1>`;
  html += `<div class="detail-status ${stockCls}">${esc(stockText)}</div>`;
  html += `<p class="detail-price">HK$${p.price}</p>`;
  if (desc) html += `<p class="detail-description">${esc(desc)}</p>`;
  html += scentHtml;
  html += `<div class="specs-matrix">${specsRows}</div>`;
  html += buildFoldouts(lang, extras.policy || {});
  html += buildAddonsHtml(addons, lang);
  html += '</div></div>';
  html += buildRecommendHtml(recommend, lang);
  return html;
}

// 替换 #detailContainer 占位为完整 SSR 正文
export function injectDetailBody(html, bodyHtml) {
  const re = /<div class="detail-container" id="detailContainer">[\s\S]*?<\/div>\s*<\/div>/;
  return html.replace(re, () => bodyHtml);
}

// ===================== 博客 SSR =====================
export async function fetchBlogPosts(limit = 10) {
  const select = 'id,title,title_en,content,content_en,image_url,created_at,excerpt,category';
  const res = await fetch(`${SUPABASE_URL}/rest/v1/blog_posts?is_published=eq.true&select=${select}&order=created_at.desc&limit=${limit}`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  return Array.isArray(arr) ? arr : [];
}

export async function fetchBlogPost(id) {
  const select = 'id,title,title_en,content,content_en,image_url,created_at,updated_at,excerpt,category,slug';
  const res = await fetch(`${SUPABASE_URL}/rest/v1/blog_posts?id=eq.${encodeURIComponent(id)}&is_published=eq.true&select=${select}`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  return Array.isArray(arr) && arr.length > 0 ? arr[0] : null;
}

// 不限发布状态查询单篇（用于判断文章是已下架还是从未存在）
export async function fetchBlogPostAnyStatus(id) {
  const select = 'id,title,title_en,content,content_en,image_url,created_at,updated_at,excerpt,category,slug,is_published';
  const res = await fetch(`${SUPABASE_URL}/rest/v1/blog_posts?id=eq.${encodeURIComponent(id)}&select=${select}`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  if (!res.ok) throw new Error(`fetchBlogPostAnyStatus ${res.status}`);
  const arr = await res.json();
  return Array.isArray(arr) && arr.length > 0 ? arr[0] : null;
}

// 按 slug 找一篇在架且 id 不同的文章（重复发文 301 合并目标）
export async function findPublishedBlogBySlug(slug, excludeId) {
  if (!slug) return null;
  const select = 'id,slug,title,title_en';
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/blog_posts?is_published=eq.true&slug=eq.${encodeURIComponent(slug)}&id=neq.${encodeURIComponent(excludeId)}&select=${select}&limit=1`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } }
  );
  if (!res.ok) throw new Error(`findPublishedBlogBySlug ${res.status}`);
  const arr = await res.json();
  return Array.isArray(arr) && arr.length > 0 ? arr[0] : null;
}

// 按 slug 找一篇在架且 id 不同的商品（下架/重复商品 301 合并目标）
export async function findActiveProductBySlug(slug, excludeId) {
  if (!slug) return null;
  const select = 'id,slug,name_zh,name_en';
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/products?is_active=eq.true&slug=eq.${encodeURIComponent(slug)}&id=neq.${encodeURIComponent(excludeId)}&select=${select}&limit=1`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } }
  );
  if (!res.ok) throw new Error(`findActiveProductBySlug ${res.status}`);
  const arr = await res.json();
  return Array.isArray(arr) && arr.length > 0 ? arr[0] : null;
}

function blogName(p, lang) { return lang === 'en' ? (p.title_en || p.title || '') : (p.title || p.title_en || ''); }

function plainText(content) {
  if (!content) return '';
  try {
    const blocks = JSON.parse(content);
    if (Array.isArray(blocks)) {
      return blocks.map(b => (b.content && b.content.text) ? b.content.text : '').join(' ').trim();
    }
  } catch { /* 纯文本 */ }
  return String(content).replace(/<[^>]+>/g, '').trim();
}

// 博客列表卡片
export function buildBlogCard(p, lang) {
  const name = blogName(p, lang);
  // 卡片摘要按站点语言取正文：中文站优先中文 content，英文站优先 content_en；excerpt 为单一字段，仅中文站优先使用
  const summarySource = lang === 'en'
    ? (plainText(p.content_en || p.content || '') || p.excerpt || '')
    : (p.excerpt || plainText(p.content || p.content_en || ''));
  const summary = summarySource.slice(0, 100);
  const date = (p.created_at || '').slice(0, 10);
  const img = p.image_url || '';
  let h = '<div class="post-card">';
  if (img) h += `<img src="${esc(img)}" class="post-cover" alt="${esc(name)} - RoyalSpl Florist Hong Kong">`;
  h += `<div class="post-body"><h2 class="post-title"><a href="blog-detail?id=${p.id}">${esc(name)}</a></h2>`;
  if (summary) h += `<p class="post-summary">${esc(summary)}</p>`;
  if (date) h += `<p class="post-date">${esc(date)}</p>`;
  h += '</div></div>';
  return h;
}

// 博客正文：纯文本按段落转 <p>
export function buildArticleBody(p, lang) {  const name = blogName(p, lang);
  const raw = lang === 'en' ? (p.content_en || p.content || '') : (p.content || p.content_en || '');
  const date = (p.created_at || '').slice(0, 10);
  let html = `<h1 class="article-title">${esc(name)}</h1>`;
  if (date) html += `<p class="article-date">${esc(date)}</p>`;
  if (p.image_url) html += `<img src="${esc(p.image_url)}" class="article-cover" alt="${esc(name)}">`;
  const paras = String(raw).split(/\n\s*\n|\r?\n/).map(s => s.trim()).filter(Boolean);
  if (paras.length) {
    paras.forEach(pa => { html += `<div class="block"><p>${esc(pa)}</p></div>`; });
  }
  return html;
}

// 博客详情：注入 title / meta / BlogPosting JSON-LD
export function injectBlogHead(html, post, lang, pageUrl) {
  const name = blogName(post, lang);
  // meta 摘要按站点语言取正文：中文页优先中文 content，英文页优先 content_en；excerpt 为单一字段，仅中文站优先使用
  const descSource = lang === 'en'
    ? (plainText(post.content_en || post.content || '') || post.excerpt || '')
    : (post.excerpt || plainText(post.content || post.content_en || ''));
  const desc = descSource.slice(0, 160);
  const image = post.image_url || 'https://www.royalspl.shop/assets/og-share.jpg';
  const date = post.created_at || '';
  const title = lang === 'en'
    ? `${name} | RoyalSpl Florist Hong Kong Flower Delivery`
    : `${name} | RoyalSpl Florist 香港花店`;

  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>`);
  html = setMeta(html, 'name', 'description', desc);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', desc);
  html = setMeta(html, 'property', 'og:image', image);
  html = setMeta(html, 'property', 'og:url', pageUrl);
  html = setCanonical(html, pageUrl);
  const blogId = post.id || (pageUrl.match(/[?&]id=([^&]+)/) || [])[1];
  if (blogId) {
    const zhBlog = `https://www.royalspl.shop/blog-detail?id=${blogId}`;
    const enBlog = `https://www.royalspl.shop/en/blog-detail?id=${blogId}`;
    // 仅当文章有英文标题时才声明 en 交替，避免指向不存在的英文版
    html = applyHreflangSet(html, {
      zh: zhBlog, en: enBlog, xDefault: zhBlog,
      hasEn: !!(post.title_en || '').trim()
    });
  }
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', desc);
  html = setMeta(html, 'name', 'twitter:image', image);

  const ldRe = /<script type="application\/ld\+json" id="blogJsonLd">([\s\S]*?)<\/script>/;
  const m = html.match(ldRe);
  if (m) {
    const ld = JSON.parse(m[1]);
    ld.headline = name;
    ld.description = desc;
    ld.image = image;
    ld.datePublished = date;
    ld.dateModified = post.updated_at || date;
    if (!ld.mainEntityOfPage) ld.mainEntityOfPage = { '@type': 'WebPage' };
    ld.mainEntityOfPage['@id'] = pageUrl;
    html = html.replace(ldRe, () => `<script type="application/ld+json" id="blogJsonLd">\n${JSON.stringify(ld, null, 2)}\n</script>`);
  }
  return html;
}

// ===================== FAQ SSR =====================
async function fetchSetting(key) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?setting_key=eq.${encodeURIComponent(key)}&select=setting_value`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  return Array.isArray(arr) && arr[0] ? arr[0].setting_value : null;
}

function parseFaqs(raw) {
  const txt = String(raw || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
  const paras = txt.split(/\n\s*\n|\r?\n/).map(s => s.trim()).filter(Boolean);
  const faqs = [];
  let i = 0;
  while (i < paras.length) {
    const q = paras[i];
    if (/[？?]/.test(q)) {
      const ans = [];
      let j = i + 1;
      while (j < paras.length && !/[？?]$/.test(paras[j])) { ans.push(paras[j]); j++; }
      faqs.push({ question: q, answer: ans.join(' ') });
      i = j;
    } else { i++; }
  }
  return faqs;
}

export async function fetchFaqs(lang) {
  const key = lang === 'en' ? 'faq_content_en' : 'faq_content';
  let raw = await fetchSetting(key);
  if (lang === 'en' && (!raw || !String(raw).trim())) raw = await fetchSetting('faq_content');
  return parseFaqs(raw);
}

export function buildFaqCards(faqs) {
  if (!faqs || faqs.length === 0) return '<div class="empty-state"></div>';
  return faqs.map((f, idx) =>
    `<div class="faq-card${idx === 0 ? ' open' : ''}"><div class="faq-q" onclick="this.parentElement.classList.toggle('open')">` +
    `<span class="q-text">${esc(f.question)}</span><span class="q-toggle">+</span></div>` +
    `<div class="faq-a">${esc(f.answer)}</div></div>`
  ).join('');
}

// ===================== 隐私政策 SSR =====================
export async function fetchPrivacy(lang) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/privacy_policy?is_published=eq.true&select=content,content_en&limit=1`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  if (!Array.isArray(arr) || arr.length === 0) return '';
  const row = arr[0];
  const raw = lang === 'en' ? (row.content_en || row.content || '') : (row.content || row.content_en || '');
  return parseMarkdown(raw);
}

// 复刻前端 parseMarkdown：标题/引用/列表/换行
function parseMarkdown(raw) {
  let html = String(raw || '').replace(/\r/g, '');
  html = html.replace(/^### (.+)$/gm, (m, t) => `<h3>${t}</h3>`);
  html = html.replace(/^## (.+)$/gm, (m, t) => `<h2>${t}</h2>`);
  html = html.replace(/^# (.+)$/gm, (m, t) => `<h1>${t}</h1>`);
  html = html.replace(/^> (.+)$/gm, (m, t) => `<blockquote style="border-left:3px solid #ddd;padding-left:12px;color:#666;margin:10px 0;font-style:italic;">${t}</blockquote>`);
  html = html.replace(/^\d+\. (.+)$/gm, (m, t) => `<li style="margin:5px 0;">${t}</li>`);
  html = html.replace(/\n/g, '<br>');
  html = html.replace(/(<br>\s*){3,}/g, '<br><br>');
  return html;
}

// 通用：把内容注入指定空壳容器（保留外层开/闭标签）
export function injectContainer(html, id, content) {
  const loc = locateDivContainer(html, id);
  if (!loc) return html;
  return html.slice(0, loc.openEnd) + `\n${content}\n` + html.slice(loc.closeStart);
}

// ===================== 配送运费表 SSR =====================
export async function fetchShippingZones() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?setting_key=eq.global_shipping_zones&select=setting_value`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  if (!Array.isArray(arr) || !arr[0] || !arr[0].setting_value) return null;
  try { return JSON.parse(arr[0].setting_value); } catch { return null; }
}

const FALLBACK_ZONES = [
  { zone: '亞洲', fees: { standard: 120, medium: 450, large: 900, xl: 1800 } },
  { zone: '中東', fees: { standard: 280, medium: 750, large: 1500, xl: 3000 } },
  { zone: '大洋洲', fees: { standard: 180, medium: 600, large: 1300, xl: 2600 } },
  { zone: '北美洲', fees: { standard: 250, medium: 700, large: 1400, xl: 2800 } },
  { zone: '歐洲', fees: { standard: 280, medium: 750, large: 1500, xl: 3000 } },
  { zone: '其他地區', fees: { standard: 300, medium: 800, large: 1600, xl: 3200 } }
];

export function buildShippingTable(zones, lang) {
  const list = (zones && zones.length ? zones : FALLBACK_ZONES);
  const head = lang === 'en'
    ? ['Region', 'S', 'M', 'L', 'XL']
    : ['地區', 'S 碼', 'M 碼', 'L 碼', 'XL 碼'];
  let rows = `<tr><th>${head[0]}</th><th>${head[1]}</th><th>${head[2]}</th><th>${head[3]}</th><th>${head[4]}</th></tr>`;
  list.forEach(z => {
    const f = z.fees || {};
    rows += `<tr><td>${esc(z.zone)}</td><td>HK$${f.standard || 0}</td><td>HK$${f.medium || 0}</td><td>HK$${f.large || 0}</td><td>HK$${f.xl || 0}</td></tr>`;
  });
  return `<table class="dlv-table">${rows}</table>`;
}

// ===================== 首页设置 SSR =====================
export async function fetchHomepageSettings() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/homepage_settings?select=*&limit=1`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  return Array.isArray(arr) && arr[0] ? arr[0] : null;
}

// 注入首页品牌介绍段落（about_text 为后台富文本，原样写入容器）
export function injectHomeAbout(html, settings, lang) {
  if (!settings) return html;
  const about = lang === 'en' ? (settings.about_text_en || '') : (settings.about_text || '');
  if (!about || !about.trim()) return html;
  return html.replace(/(<p[^>]*id="aboutText"[^>]*>)[\s\S]*?<\/p>/, (m, p1) => `${p1}${about}</p>`);
}

// ===================== 列表页标签内链 pill SSR =====================
// 英文标签显示名（occasion/flower 命中项；未命中回退中文，与前端 translateTag 行为一致）
const TAG_TRANSLATIONS = {
  '戀愛': 'Love', '生日': 'Birthday', '情人節': "Valentine's Day", '母親節': "Mother's Day",
  '中秋節': 'Mid-Autumn Festival', '畢業季': 'Graduation', '聖誕節': 'Christmas',
  '婚禮': 'Wedding', '紀念日': 'Anniversary', '探病': 'Get Well', '開張': 'Grand Opening',
  '喬遷': 'Housewarming', '商務送禮': 'Business Gift', '企業周年': 'Corporate Anniversary', '求婚': 'Proposal',
  '玫瑰': 'Rose', '鬱金香': 'Tulip', '芍藥': 'Peony', '百合': 'Lily', '康乃馨': 'Carnation',
  '向日葵': 'Sunflower', '滿天星': "Baby's Breath", '蘭花': 'Orchid', '牡丹': 'Peony', '進口鮮花': 'Imported Flowers',
  '配草': 'Filler Greenery', '尤加利葉': 'Eucalyptus', '飛燕草': 'Delphinium', '洋桔梗': 'Eustoma',
  '繡球花': 'Hydrangea', '乒乓': 'Ping Pong', '進口千代': 'Imported Orchid', '進口蝴蝶蘭': 'Imported Phalaenopsis',
  '鳶尾花': 'Iris', '蕾絲花': 'Lace Flower', '奧斯汀玫瑰': 'Austin Rose', '小菊': 'Mum'
};

export async function fetchNavTags() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/tag_settings?is_active=eq.true&select=tag_type,tag_name&order=sort_order.asc`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  const arr = await res.json();
  const out = { occasions: [], flowers: [] };
  if (!Array.isArray(arr)) return out;
  arr.forEach(t => {
    if (t.tag_type === 'occasion') out.occasions.push(t.tag_name);
    else if (t.tag_type === 'flower') out.flowers.push(t.tag_name);
  });
  return out;
}

function tagLink(zh, lang) {
  if (lang === 'en') {
    const slug = TAG_SLUG[zh] || encodeURIComponent(zh);
    return `/en/products?tag=${slug}`;
  }
  return `/products?tag=${encodeURIComponent(zh)}`;
}

function tagLabel(zh, lang) {
  return lang === 'en' ? (TAG_TRANSLATIONS[zh] || zh) : zh;
}

export function buildNavPillsHtml(tags, lang) {
  const SHOW = 8;
  const shown = tags.slice(0, SHOW);
  const extra = tags.slice(SHOW);
  const pill = zh => `<a href="${tagLink(zh, lang)}" class="nav-pill">${esc(tagLabel(zh, lang))}</a>`;
  let html = shown.map(pill).join('');
  if (extra.length > 0) {
    html += '<div class="nav-pill-extra" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">';
    html += extra.map(pill).join('');
    html += '</div>';
  }
  const more = lang === 'en' ? '/en/categories' : '/categories';
  const moreTxt = lang === 'en' ? 'More' : '更多';
  html += `<a href="${more}" class="nav-more-link">${moreTxt}<span class="nav-more-arrow">→</span></a>`;
  return html;
}

export function injectNavPills(html, tags, lang) {
  const afterOcc = injectContainer(html, 'navOccasions', buildNavPillsHtml(tags.occasions, lang));
  return injectContainer(afterOcc, 'navFlowers', buildNavPillsHtml(tags.flowers, lang));
}

// ===================== 首页 Hero 轮播 SSR =====================
// 解析 hero_images（字符串 JSON / 对象 / 纯 URL），回退 hero_image
function parseHeroItems(settings) {
  const raw = settings.hero_images;
  let items = [];
  if (Array.isArray(raw) && raw.length) {
    items = raw.map(x => {
      if (typeof x === 'string') {
        try { const o = JSON.parse(x); if (o && typeof o === 'object' && o.url) return o; } catch {}
        return { url: x, link: '', text: '' };
      }
      return { url: (x && x.url) || '', link: (x && x.link) || '', text: (x && x.text) || '' };
    }).filter(o => o.url);
  } else if (settings.hero_image) {
    items = [{ url: settings.hero_image, link: '', text: '' }];
  }
  return items;
}

export function injectHeroSlides(html, settings, lang = 'zh') {
  if (!settings) return html;
  const items = parseHeroItems(settings);
  if (!items.length) return html;
  const slides = items.map((o, i) => {
    const active = i === 0 ? ' active' : '';
    const link = normalizeSiteLink(o.link || '', lang);
    const cta = o.text
      ? `<a class="hero-slide-cta"${link ? ` href="${esc(link)}"` : ''}>${esc(o.text)}</a>`
      : '';
    return `<div class="hero-slide${active}"${link ? ` data-link="${esc(link)}"` : ''} style="background-image:url('${esc(o.url)}')">${cta}</div>`;
  }).join('');
  const dots = items.map((_, i) => `<div class="hero-dot${i === 0 ? ' active' : ''}"></div>`).join('');
  html = injectContainer(html, 'heroSlides', slides);
  html = injectContainer(html, 'heroDots', dots);
  return html;
}

// 注入首页 Hero 主标题 / 副标题到静态 HTML（供不跑 JS 的爬虫直接读取）
export function injectHeroText(html, settings, lang) {
  if (!settings) return html;
  const title = lang === 'en' ? (settings.hero_title_en || settings.hero_title || '') : (settings.hero_title || '');
  const subtitle = lang === 'en' ? (settings.hero_subtitle_en || settings.hero_subtitle || '') : (settings.hero_subtitle || '');
  if (title && title.trim()) {
    html = html.replace(/(<h1[^>]*id="heroTitle"[^>]*>)[\s\S]*?(<\/h1>)/, (m, p1, p2) => `${p1}${esc(title)}${p2}`);
  }
  if (subtitle && subtitle.trim()) {
    html = html.replace(/(<p[^>]*id="heroSubtitle"[^>]*>)[\s\S]*?(<\/p>)/, (m, p1, p2) => `${p1}${esc(subtitle)}${p2}`);
  }
  return html;
}

// ===================== 列表页分类描述正文 SSR =====================
export function injectCategoryIntro(html, { category, lang, cats }) {
  if (!category || !Array.isArray(cats) || !cats.length) return html;
  const cat = cats.find(c => String(c.id) === String(category)) || cats.find(c => c.name_zh === category);
  if (!cat) return html;
  const descRaw = lang === 'en' ? (cat.description_en || cat.description || '') : (cat.description || '');
  if (!descRaw || !descRaw.trim()) return html;
  const block = `<div id="categoryIntro" style="max-width:900px;margin:0 auto 26px;padding:18px 22px;font-size:14px;line-height:1.9;color:#555;background:#faf7f2;border-left:4px solid #c9a227;border-radius:6px;text-align:left;">${descRaw}</div>`;
  const re = /<div class="filter-section">/;
  if (re.test(html)) {
    return html.replace(re, () => `${block}<div class="filter-section">`);
  }
  return html;
}
