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
