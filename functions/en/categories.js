import { fetchCategories, buildCatCardEn, injectGrid, fetchSeoOverride, applySeoOverride } from '../_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const staticRes = await env.ASSETS.fetch(new URL('/en/categories.html', url.origin));
  let html = await staticRes.text();

  try {
    const cats = await fetchCategories();
    if (cats.length > 0) {
      html = injectGrid(html, 'categoriesGrid', cats.map(buildCatCardEn).join(''));
    }
    html = applySeoOverride(html, await fetchSeoOverride('en/categories.html'));
  } catch (e) {
    console.log('en/categories SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
