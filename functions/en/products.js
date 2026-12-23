import {
  fetchActiveProducts, buildCardEn, injectGrid, injectCount, injectItemList, itemListItems,
  fetchSeoOverride, applySeoOverride, fetchCategories, buildFilterSeo, applyFilterSeo,
  fetchNavTags, injectNavPills, injectCategoryIntro
} from '../_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const staticRes = await env.ASSETS.fetch(new URL('/en/products.html', url.origin));
  let html = await staticRes.text();

  try {
    const filters = {
      tag: url.searchParams.get('tag') || undefined,
      category: url.searchParams.get('category') || undefined,
      q: url.searchParams.get('search') || url.searchParams.get('q') || undefined
    };
    const products = await fetchActiveProducts(filters);
    if (products.length > 0) {
      const cards = products.map(buildCardEn).join('');
      html = injectGrid(html, 'productsGrid', cards);
      html = injectCount(html, 'productsCount', `${products.length} Flowers`);
      html = injectItemList(html, itemListItems(products, 'en'));
    }
    const tags = await fetchNavTags();
    html = injectNavPills(html, tags, 'en');
    const hasFilter = filters.tag || filters.category || filters.q;
    if (hasFilter) {
      const cats = await fetchCategories();
      const seo = buildFilterSeo({ category: filters.category, tag: filters.tag, lang: 'en', cats });
      html = applyFilterSeo(html, seo);
      html = injectCategoryIntro(html, { category: filters.category, lang: 'en', cats });
    } else {
      html = applySeoOverride(html, await fetchSeoOverride('en/products.html'));
    }
  } catch (e) {
    console.log('en/products SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
