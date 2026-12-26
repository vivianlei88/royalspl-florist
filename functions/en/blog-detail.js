import { fetchBlogPost, fetchBlogPostAnyStatus, findPublishedBlogBySlug, buildArticleBody, fetchActiveProducts, injectContainer, productImage, esc, injectBlogHead } from '../_lib.js';

function relatedHtml(products, lang) {
  if (!products || products.length === 0) return '';
  const cards = products.map(p => {
    const img = productImage(p);
    const name = lang === 'en' ? (p.name_en || p.name_zh || '') : (p.name_zh || p.name_en || '');
    const imgHtml = img
      ? `<img src="${esc(img)}" alt="${esc(name)}" style="width:100%;height:180px;object-fit:cover;">`
      : `<div style="width:100%;height:180px;background:#eee;display:flex;align-items:center;justify-content:center;font-size:40px;"></div>`;
    return `<a href="product-detail?id=${p.id}" style="text-decoration:none;color:inherit;display:block;">` +
      `<div style="border-radius:8px;overflow:hidden;background:#f9f9f9;">${imgHtml}` +
      `<div style="padding:12px;"><div style="font-size:14px;font-weight:600;color:#1A1A1A;margin-bottom:5px;">${esc(name)}</div>` +
      `<div style="font-size:14px;color:#888;">HK$${p.price}</div></div></div></a>`;
  }).join('');
  return `<div class="related-products-section" style="margin-top:50px;padding-top:30px;border-top:1px solid #eee;">` +
    `<h2 style="font-size:22px;font-weight:600;margin-bottom:20px;color:#1A1A1A;">Related Florist Picks</h2>` +
    `<div id="relatedProducts" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:20px;">${cards}</div></div>`;
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const origin = url.origin;
  const staticRes = await env.ASSETS.fetch(new URL('/en/blog-detail.html', origin));
  let html = await staticRes.text();

  try {
    if (id) {
      const post = await fetchBlogPost(id);
      if (post) {
        const pageUrl = `https://www.royalspl.shop/en/blog-detail?id=${id}`;
        html = injectBlogHead(html, post, 'en', pageUrl);
        const related = await fetchActiveProducts({});
        const bodyHtml = buildArticleBody(post, 'en') + relatedHtml(related.slice(0, 4), 'en');
        html = injectContainer(html, 'articleContent', bodyHtml);
      } else {
        // Unpublished or missing: 301 duplicate to the live article with the same slug, otherwise 404 (avoid soft 404)
        const gone = await fetchBlogPostAnyStatus(id);
        if (gone && gone.is_published === false && gone.slug) {
          const dup = await findPublishedBlogBySlug(gone.slug, gone.id);
          if (dup) {
            return new Response(null, {
              status: 301,
              headers: { Location: `https://www.royalspl.shop/en/blog-detail?id=${dup.id}`, 'cache-control': 'public, max-age=300' }
            });
          }
        }
        return new Response(html, {
          status: 404,
          headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
        });
      }
    }
  } catch (e) {
    console.log('en/blog-detail SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
