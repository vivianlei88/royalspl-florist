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
  return html.replace(re, `$1${esc(val)}$2`);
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

// 注入商品卡到 #gridId，替换占位内容
export function injectGrid(html, gridId, cardsHtml) {
  const re = new RegExp(`(<div[^>]*id="${gridId}">)[\\s\\S]*?(</div>)`);
  return html.replace(re, (m, g1, g2) => `${g1}\n${cardsHtml}\n${g2}`);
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
  const href = `products.html?category=${encodeURIComponent(cat.name_zh)}`;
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
  const href = `products.html?category=${cat.id}`;
  let h = `<a href="${href}" class="category-card">${imgHtml}<div class="category-card-text">`;
  if (cat.name_en) h += `<p class="category-card-en">${esc(cat.name_en)}</p>`;
  h += `<h3 class="category-card-zh">${esc(cat.name_en || cat.name_zh)}</h3>`;
  if (cat.description_en) h += `<p class="category-card-desc">${esc(cat.description_en)}</p>`;
  h += `</div></a>`;
  return h;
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
  const link = card.link_url || `products.html?category=${encodeURIComponent(card.title_zh || '')}`;
  let desc = card.description || '';
  if (desc.length > 50) desc = desc.substring(0, 50) + '...';
  let h = `<a href="${esc(link)}" class="collection-card collection-card-${idx + 1}">${imgHtml}<div class="collection-card-text">`;
  if (card.title_en) h += `<p class="en">${esc(card.title_en)}</p>`;
  h += `<h3 class="zh">${esc(card.title_zh || '')}</h3>`;
  if (desc) h += `<p class="collection-card-desc">${esc(desc)}</p>`;
  h += `</div></a>`;
  return h;
}

export function buildCollectionCardEn(card, idx) {
  const img = card.image_url || '';
  const imgHtml = img
    ? `<div class="collection-card-img-wrap"><img src="${esc(img)}" alt="${esc(card.title_en || card.title_zh || 'Collection')}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;"></div>`
    : `<div class="collection-card-img-wrap" style="background:#F3EFEA;display:flex;align-items:center;justify-content:center;"></div>`;
  const link = card.link_url || `products.html?category=${encodeURIComponent(card.title_en || '')}`;
  let desc = card.description || '';
  if (desc.length > 50) desc = desc.substring(0, 50) + '...';
  let h = `<a href="${esc(link)}" class="collection-card collection-card-${idx + 1}">${imgHtml}<div class="collection-card-text">`;
  if (card.title_en) h += `<p class="en">${esc(card.title_en)}</p>`;
  h += `<h3 class="zh">${esc(card.title_en || card.title_zh || '')}</h3>`;
  if (desc) h += `<p class="collection-card-desc">${esc(desc)}</p>`;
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
function buildFoldouts(lang) {
  const zh = lang !== 'en';
  const ship = zh
    ? { h: '配送規則', d: '香港本地配送：每天 10:00–18:00 專人速遞；訂單滿 HK$600 市區免費送貨。全球配送（乾花／永生花）按尺寸與目的地計費。' }
    : { h: 'Delivery Policy', d: 'Hong Kong local delivery: daily 10:00–18:00 courier; free urban delivery over HK$600. Worldwide delivery (dried/preserved flowers) charged by size and destination.' };
  const ret = zh
    ? { h: '退換貨政策', d: '鮮花、乾花及永生花材屬手作易損及定制類藝品，售出後概不接受退換貨（不適用 7 天無理由退貨）。' }
    : { h: 'Return & Refund Policy', d: 'Fresh, dried and preserved flowers are handcrafted, perishable and custom-made; returns and exchanges are not accepted after purchase.' };
  const care = zh ? { h: '花材護理知識', d: '每日更換清水、斜剪花腳 45 度、避免陽光直射、定期清除枯萎花瓣。' }
    : { h: 'Flower Care Tips', d: 'Change water daily, trim stems at 45 degrees, avoid direct sunlight, and remove wilted petals regularly.' };
  const fold = f => `<div class="seo-collapsible"><div class="seo-header" onclick="toggleSeo(this)">${esc(f.h)} <span>+<\/span></div><div class="seo-content">${esc(f.d)}</div></div>`;
  return `<div class="detail-seo-section" style="margin-top:30px;">${fold(ship)}${fold(ret)}${fold(care)}</div>`;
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
  html += buildFoldouts(lang);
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
