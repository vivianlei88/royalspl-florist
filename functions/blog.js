import { fetchBlogPosts, buildBlogCard, injectContainer, fetchSeoOverride, applySeoOverride } from './_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const origin = new URL(request.url).origin;
  const staticRes = await env.ASSETS.fetch(new URL('/blog.html', origin));
  let html = await staticRes.text();

  try {
    // 全量注入文章卡片，供不执行 JS 的爬虫在初始 HTML 拿到全部内链；前端仍按 PAGE_SIZE 分页加载，互不影响
    const posts = await fetchBlogPosts(1000);
    if (posts.length > 0) {
      const cards = posts.map(p => buildBlogCard(p, 'zh')).join('');
      html = injectContainer(html, 'postsList', cards);
    }
    html = applySeoOverride(html, await fetchSeoOverride('blog.html'));
  } catch (e) {
    console.log('blog SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
