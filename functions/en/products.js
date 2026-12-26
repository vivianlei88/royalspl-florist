import {
  fetchActiveProducts, buildCardEn, injectGrid, injectCount, injectItemList, itemListItems,
  fetchSeoOverride, applySeoOverride, fetchCategories, buildFilterSeo, applyFilterSeo,
  fetchNavTags, injectNavPills, injectCategoryIntro, setCanonical, setMeta, applyHreflangSet
} from '../_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // Canonical normalization: redirect localized category name params to numeric id.
  const rawCategory = url.searchParams.get('category');
  if (rawCategory && !/^\d+$/.test(rawCategory)) {
    try {
      const cats = await fetchCategories();
      const hit = cats.find(c => c.name_zh === rawCategory || c.name_en === rawCategory);
      if (hit) {
        url.searchParams.set('category', String(hit.id));
        return Response.redirect(url.toString(), 301, {
          headers: { 'cache-control': 'public, max-age=86400' }
        });
      }
    } catch (e) {
      console.log('category normalize error:', e);
    }
  }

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
      // Category landing pages have unique SEO content: self-canonical with category param.
      // tag/search views stay canonical to the plain listing page.
      if (filters.category) {
        const canon = new URL(url.origin + url.pathname);
        canon.searchParams.set('category', filters.category);
        html = setCanonical(html, canon.toString());
        html = setMeta(html, 'property', 'og:url', canon.toString());
        if (/^\d+$/.test(filters.category)) {
          html = applyHreflangSet(html, {
            zh: `https://www.royalspl.shop/products?category=${filters.category}`,
            en: `https://www.royalspl.shop/en/products?category=${filters.category}`,
            xDefault: `https://www.royalspl.shop/products?category=${filters.category}`
          });
        }
      }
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
