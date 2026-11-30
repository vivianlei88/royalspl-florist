// Middleware: 301 redirect old ?slug= URLs to listing pages
// New site uses ?id= numeric param only; ?slug= causes duplicate content in Google

// 英文站标签：中文 tag → 英文 slug（与 /js/tag-slug.js 保持一致）
const TAG_SLUG = {
  '戀愛': 'romance', '生日': 'birthday', '情人節': 'valentines-day', '母親節': 'mothers-day',
  '中秋節': 'mid-autumn-festival', '畢業季': 'graduation', '聖誕節': 'christmas',
  '婚禮': 'wedding', '紀念日': 'anniversary', '探病': 'get-well', '開張': 'grand-opening',
  '喬遷': 'housewarming', '商務送禮': 'business-gifting', '企業周年': 'corporate-anniversary',
  '裝飾擺設': 'decorative-display', '求婚': 'proposal', '空間設計': 'space-design',
  '玫瑰': 'rose', '鬱金香': 'tulip', '芍藥': 'peony', '百合': 'lily', '康乃馨': 'carnation',
  '向日葵': 'sunflower', '滿天星': 'babys-breath', '蘭花': 'orchid', '牡丹': 'tree-peony',
  '進口鮮花': 'imported-flowers', '蝴蝶蘭': 'phalaenopsis', '尤加利葉': 'eucalyptus',
  '飛燕草': 'delphinium', '洋桔梗': 'lisianthus', '繡球花': 'hydrangea', '乒乓': 'ping-pong',
  '進口千代': 'imported-senryo', '進口蝴蝶蘭': 'imported-phalaenopsis', '配草': 'greenery',
  '鳶尾花': 'iris', '蕾絲花': 'queen-annes-lace', '乾花': 'dried-flowers', '洋牡丹': 'ranunculus',
  '奧斯汀玫瑰': 'austin-rose', '小菊': 'mum',
  '全球配送': 'global-delivery', '即日鮮花': 'same-day-flowers'
};
// 英文站分类：中文分类名 → 数字 id
const CAT_ZH_ID = {
  '日式鮮花束': '1', '家居與空間美學': '12', '進口牡丹/芍藥花': '6', '即日鮮花': '9',
  '法式田園自然風': '5', '日式永生花': '8', '新娘花禮': '7', 'RoyalSpl 花藝': '10',
  '商務花束': '11', '香港鮮花抱抱桶': '14', '花藝配件': '13'
};
const hasCJK = (s) => /[一-鿿]/.test(s || '');

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  
  // product-detail with ?slug= but no ?id=
  if ((path === '/product-detail' || path === '/product-detail.html') && 
      url.searchParams.has('slug') && !url.searchParams.has('id')) {
    return Response.redirect(new URL('/products.html', request.url), 301);
  }
  
  // en/product-detail with ?slug= but no ?id=
  if ((path === '/en/product-detail' || path === '/en/product-detail.html') && 
      url.searchParams.has('slug') && !url.searchParams.has('id')) {
    return Response.redirect(new URL('/en/products.html', request.url), 301);
  }
  
  // blog-detail with ?slug= but no ?id=
  if ((path === '/blog-detail' || path === '/blog-detail.html') && 
      url.searchParams.has('slug') && !url.searchParams.has('id')) {
    return Response.redirect(new URL('/blog.html', request.url), 301);
  }
  
  // en/blog-detail with ?slug= but no ?id=
  if ((path === '/en/blog-detail' || path === '/en/blog-detail.html') && 
      url.searchParams.has('slug') && !url.searchParams.has('id')) {
    return Response.redirect(new URL('/en/blog.html', request.url), 301);
  }
  
  // 英文列表页：旧中文 tag / 分类名参数 301 到英文 slug / 数字 id（中文站不跳转）
  if (path === '/en/products' || path === '/en/products.html') {
    let changed = false;
    const params = url.searchParams;
    const tag = params.get('tag');
    if (tag && hasCJK(tag) && TAG_SLUG[tag]) { params.set('tag', TAG_SLUG[tag]); changed = true; }
    const cat = params.get('category');
    if (cat && hasCJK(cat) && CAT_ZH_ID[cat]) { params.set('category', CAT_ZH_ID[cat]); changed = true; }
    if (changed) {
      const dest = new URL(url.origin + path + '?' + params.toString());
      return Response.redirect(dest, 301);
    }
  }

  return context.next();
}
