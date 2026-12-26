import { fetchBlogPost, fetchBlogPostAnyStatus, findPublishedBlogBySlug, buildArticleBody, fetchActiveProducts, injectContainer, productImage, esc, injectBlogHead } from './_lib.js';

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
    `<h2 style="font-size:22px;font-weight:600;margin-bottom:20px;color:#1A1A1A;">相關花藝推薦</h2>` +
    `<div id="relatedProducts" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:20px;">${cards}</div></div>`;
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const origin = url.origin;
  const staticRes = await env.ASSETS.fetch(new URL('/blog-detail.html', origin));
  let html = await staticRes.text();

  try {
    if (id) {
      const post = await fetchBlogPost(id);
      if (post) {
        const pageUrl = `https://www.royalspl.shop/blog-detail?id=${id}`;
        html = injectBlogHead(html, post, 'zh', pageUrl);
        const related = await fetchActiveProducts({});
        const bodyHtml = buildArticleBody(post, 'zh') + relatedHtml(related.slice(0, 4), 'zh');
        html = injectContainer(html, 'articleContent', bodyHtml);
      } else {
        // 已下架或不存在：重复发文 301 合并到同 slug 的在架篇，其余返回 404，避免 200 空壳 soft 404
        const gone = await fetchBlogPostAnyStatus(id);
        if (gone && gone.is_published === false && gone.slug) {
          const dup = await findPublishedBlogBySlug(gone.slug, gone.id);
          if (dup) {
            return new Response(null, {
              status: 301,
              headers: { Location: `https://www.royalspl.shop/blog-detail?id=${dup.id}`, 'cache-control': 'public, max-age=300' }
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
    console.log('blog-detail SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
