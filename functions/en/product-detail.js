export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const productId = url.searchParams.get('id');

  // 读取英文静态 HTML
  const staticUrl = new URL('/en/product-detail.html', url.origin);
  const staticRes = await env.ASSETS.fetch(staticUrl);
  let html = await staticRes.text();

  if (productId) {
    try {
      const supabaseUrl = 'https://gefqlrmozxbgfhxgngtg.supabase.co';
      const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZnFscm1venhiZ2ZoeGduZ3RnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyOTI0MDQsImV4cCI6MjEwMTg2ODQwNH0.oH0fI1xpKn6arQlpvznrXXMMWsD1ZxNazRP4LZeZ68Y';

      const res = await fetch(`${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(productId)}&select=*`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
      });
      const products = await res.json();

      if (products && products.length > 0 && products[0].is_active !== false) {
        const p = products[0];
        const price = p.price || 0;
        const nameEn = p.name_en || p.name_zh || 'RoyalSpl Florist Product';
        const descEn = (p.description_en || p.seo_description || p.description || '').replace(/</g, '&lt;').substring(0, 150);
        let image = 'https://www.royalspl.shop/assets/og-share.jpg';
        if (p.images && Array.isArray(p.images) && p.images.length > 0) image = p.images[0];
        else if (p.image_url) image = p.image_url;

        const isPre = p.stock === '預訂' || p.is_preorder === true;
        const avail = isPre ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock';
        const availText = isPre ? 'Pre-order, ' + (p.delivery_days || 3) + ' days' : 'In stock';
        const pageUrl = `https://www.royalspl.shop/en/product-detail?id=${encodeURIComponent(productId)}`;

        // 标题：SEO 标题不含中文才用，否则英文名 + 品牌后缀
        const cleanSeo = p.seo_title && p.seo_title.trim();
        const titleEn = (cleanSeo && !/[\u4e00-\u9fff]/.test(cleanSeo))
          ? cleanSeo
          : `${nameEn} | RoyalSpl Florist Hong Kong Flower Delivery`;

        // 1) <title>
        html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(titleEn)}</title>`);

        // 2) meta / og / twitter / canonical
        html = setMeta(html, 'name', 'description', descEn);
        html = html.replace(/(<link rel="canonical"[^>]*href=")[^"]*(")/, `$1${pageUrl}$2`);
        html = setMeta(html, 'property', 'og:title', titleEn);
        html = setMeta(html, 'property', 'og:description', descEn);
        html = setMeta(html, 'property', 'og:image', image);
        html = setMeta(html, 'property', 'og:url', pageUrl);
        html = setMeta(html, 'name', 'twitter:title', titleEn);
        html = setMeta(html, 'name', 'twitter:description', descEn);
        html = setMeta(html, 'name', 'twitter:image', image);

        // 3) Product JSON-LD 重建
        const ldRe = /<script type="application\/ld\+json" id="productJsonLd">([\s\S]*?)<\/script>/;
        const m = html.match(ldRe);
        if (m) {
          const ld = JSON.parse(m[1]);
          ld.name = nameEn;
          ld.image = image;
          ld.description = (p.description_en || p.description || '').substring(0, 300);
          if (p.sku) ld.sku = p.sku;
          ld.offers = ld.offers || {};
          ld.offers.url = pageUrl;
          ld.offers.priceCurrency = 'HKD';
          ld.offers.price = String(price);
          ld.offers.availability = avail;
          html = html.replace(ldRe, `<script type="application/ld+json" id="productJsonLd">\n${JSON.stringify(ld, null, 2)}\n</script>`);
        }

        // 4) 首屏静态概要
        const skeleton = `
            <div class="detail-image-area"><img src="${esc(image)}" alt="${esc(nameEn)}" style="width:100%;height:100%;object-fit:cover;"></div>
            <div>
              <h1>${esc(nameEn)}</h1>
              <p>HK$${price}</p>
              <p>${availText}</p>
            </div>`;
        html = html.replace(/(<div class="detail-container" id="detailContainer">)\s*<div[^>]*>[\s\S]*?<\/div>/, `$1${skeleton}`);
      }
    } catch (e) {
      console.log('en/product-detail SSR error:', e);
    }
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function setMeta(html, attr, key, val) {
  const re = new RegExp(`(<meta[^>]*${attr}="${key}"[^>]*content=")[^"]*(")`, 'i');
  return html.replace(re, `$1${esc(val)}$2`);
}
