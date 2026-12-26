import {
  fetchActiveProducts, buildCardZh, injectGrid, injectCount, injectItemList, itemListItems,
  fetchSeoOverride, applySeoOverride, fetchCategories, buildFilterSeo, applyFilterSeo,
  fetchNavTags, injectNavPills, injectCategoryIntro, setCanonical, setMeta, applyHreflangSet
} from './_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // 规范归一：中文/英文分类名参数 301 到数字 id，保证同一分类只有一个自指规范 URL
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
      // 分类页有独立标题/描述/介绍，canonical 自指带 category 参数；tag/search 仍归一列表页
      if (filters.category) {
        const canon = new URL(url.origin + url.pathname);
        canon.searchParams.set('category', filters.category);
        html = setCanonical(html, canon.toString());
        html = setMeta(html, 'property', 'og:url', canon.toString());
        // 仅数字 id 分类页输出带参数 hreflang；名称参数会在上方 301 归一
        if (/^\d+$/.test(filters.category)) {
          html = applyHreflangSet(html, {
            zh: `https://www.royalspl.shop/products?category=${filters.category}`,
            en: `https://www.royalspl.shop/en/products?category=${filters.category}`,
            xDefault: `https://www.royalspl.shop/products?category=${filters.category}`
          });
        }
      }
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
