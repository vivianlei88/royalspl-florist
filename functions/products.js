import {
  fetchActiveProducts, buildCardZh, injectGrid, injectCount, injectItemList, itemListItems,
  fetchSeoOverride, applySeoOverride, fetchCategories, buildFilterSeo, applyFilterSeo,
  fetchNavTags, injectNavPills, injectCategoryIntro
} from './_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const staticRes = await env.ASSETS.fetch(new URL('/products.html', url.origin));
  let html = await staticRes.text();

  try {
    const filters = {
      tag: url.searchParams.get('tag') || undefined,
      category: url.searchParams.get('category') || undefined,
      q: url.searchParams.get('search') || url.searchParams.get('q') || undefined
    };
    const products = await fetchActiveProducts(filters);
    if (products.length > 0) {
      const cards = products.map(buildCardZh).join('');
      html = injectGrid(html, 'productsGrid', cards);
      html = injectCount(html, 'productsCount', `共 ${products.length} 款花藝`);
      html = injectItemList(html, itemListItems(products, 'zh'));
    }
    const tags = await fetchNavTags();
    html = injectNavPills(html, tags, 'zh');
    const hasFilter = filters.tag || filters.category || filters.q;
    if (hasFilter) {
      const cats = await fetchCategories();
      const seo = buildFilterSeo({ category: filters.category, tag: filters.tag, lang: 'zh', cats });
      html = applyFilterSeo(html, seo);
      html = injectCategoryIntro(html, { category: filters.category, lang: 'zh', cats });
    } else {
      html = applySeoOverride(html, await fetchSeoOverride('products.html'));
    }
  } catch (e) {
    console.log('products SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
