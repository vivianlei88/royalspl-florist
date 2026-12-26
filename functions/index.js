import {
  fetchCollectionCards, buildCollectionCardZh,
  fetchFeaturedProducts, buildFeaturedCardZh, injectGrid,
  fetchSeoOverride, applySeoOverride, fetchHomepageSettings, injectHomeAbout, injectHeroSlides, injectHeroText
} from './_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const staticRes = await env.ASSETS.fetch(new URL('/index.html', url.origin));
  let html = await staticRes.text();

  try {
    const cards = await fetchCollectionCards();
    if (cards.length > 0) {
      html = injectGrid(html, 'collectionsGrid', cards.slice(0, 6).map((c, i) => buildCollectionCardZh(c, i)).join(''));
    }
    const featured = await fetchFeaturedProducts();
    if (featured.length > 0) {
      html = injectGrid(html, 'featuredProducts', featured.map(buildFeaturedCardZh).join(''));
    }
    const settings = await fetchHomepageSettings();
    html = injectHomeAbout(html, settings, 'zh');
    html = injectHeroSlides(html, settings, 'zh');
    html = injectHeroText(html, settings, 'zh');
    html = applySeoOverride(html, await fetchSeoOverride('index.html'));
  } catch (e) {
    console.log('index SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
