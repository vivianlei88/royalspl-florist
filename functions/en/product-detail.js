import { esc, setMeta, applyHreflangSet, buildDetailBody, injectDetailBody, fetchAddonProducts, fetchRecommendProducts, fetchDetailPolicy, findActiveProductBySlug } from '../_lib.js';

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
        const pageUrl = `https://www.royalspl.shop/en/product-detail?id=${encodeURIComponent(productId)}`;

        // 标题：SEO 标题不含中文才用，否则英文名 + 品牌后缀
        const cleanSeo = p.seo_title && p.seo_title.trim();
        const titleEn = (cleanSeo && !/[\u4e00-\u9fff]/.test(cleanSeo))
          ? cleanSeo
          : `${nameEn} | RoyalSpl Florist Hong Kong Flower Delivery`;

        // 1) <title>
        html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(titleEn)}</title>`);

        // 2) meta / og / twitter / canonical
        html = setMeta(html, 'name', 'description', descEn);
        html = html.replace(/(<link rel="canonical"[^>]*href=")[^"]*(")/, (m, p1, p2) => `${p1}${pageUrl}${p2}`);
        html = applyHreflangSet(html, {
          zh: `https://www.royalspl.shop/product-detail?id=${productId}`,
          en: `https://www.royalspl.shop/en/product-detail?id=${productId}`,
          xDefault: `https://www.royalspl.shop/product-detail?id=${productId}`
        });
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
          html = html.replace(ldRe, () => `<script type="application/ld+json" id="productJsonLd">\n${JSON.stringify(ld, null, 2)}\n</script>`);
        }

        // 4) 注入完整详情正文（画廊/名称/价格/描述/香氛/规格/配件/推荐/折叠区）
        const [addons, recommend, policy] = await Promise.all([
          fetchAddonProducts(p.linked_addons || []),
          fetchRecommendProducts(p),
          fetchDetailPolicy('en'),
        ]);
        html = injectDetailBody(html, buildDetailBody(p, 'en', { addons, recommend, policy }));
      } else if (Array.isArray(products)) {
        // Product missing or inactive: 301 to an active same-slug replacement, otherwise 404 (avoid soft 404)
        const gone = products.length > 0 ? products[0] : null;
        if (gone && gone.is_active === false && gone.slug) {
          const dup = await findActiveProductBySlug(gone.slug, gone.id);
          if (dup) {
            return new Response(null, {
              status: 301,
              headers: { Location: `https://www.royalspl.shop/en/product-detail?id=${dup.id}`, 'cache-control': 'public, max-age=300' }
            });
          }
        }
        return new Response(html, {
          status: 404,
          headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
        });
      }
    } catch (e) {
      console.log('en/product-detail SSR error:', e);
    }
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
