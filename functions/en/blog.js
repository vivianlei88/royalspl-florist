import { fetchBlogPosts, buildBlogCard, injectContainer, fetchSeoOverride, applySeoOverride } from '../_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const origin = new URL(request.url).origin;
  const staticRes = await env.ASSETS.fetch(new URL('/en/blog.html', origin));
  let html = await staticRes.text();

  try {
    const posts = await fetchBlogPosts();
    if (posts.length > 0) {
      const cards = posts.map(p => buildBlogCard(p, 'en')).join('');
      html = injectContainer(html, 'postsList', cards);
    }
    html = applySeoOverride(html, await fetchSeoOverride('en/blog.html'));
  } catch (e) {
    console.log('en/blog SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
