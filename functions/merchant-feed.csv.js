export async function onRequest(context) {
  const { env, request } = context;

  const supabaseUrl = 'https://gefqlrmozxbgfhxgngtg.supabase.co';
  const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZnFscm1venhiZ2ZoeGduZ3RnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyOTI0MDQsImV4cCI6MjEwMTg2ODQwNH0.oH0fI1xpKn6arQlpvznrXXMMWsD1ZxNazRP4LZeZ68Y';

  // 语言分支：?lang=en 输出英文动态 feed（英文名/英文描述/en 链接）；默认中文主源。
  const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'zh';
  const isEn = lang === 'en';

  // 中文 tag → Google occasion 枚举（GMC 体系统一输出英文）。
  const OCCASION_MAP = {
    '生日': 'Birthday', '生日派對花束': 'Birthday', '生日禮物': 'Birthday', '生日花束': 'Birthday', '生日鮮花': 'Birthday',
    '情人節': "Valentine's Day", '情人節花束': "Valentine's Day",
    '母親節': "Mother's Day", '母親節花束': "Mother's Day",
    '婚禮': 'Wedding', '新娘花禮': 'Wedding', '新娘手捧花': 'Wedding', '婚禮花球': 'Wedding',
    '婚禮套裝': 'Wedding', '粉色婚禮': 'Wedding', '中式婚禮': 'Wedding', '紫色婚禮': 'Wedding',
    '新娘花球': 'Wedding', '新郎襟花': 'Wedding', '襟花': 'Wedding', '手腕花': 'Wedding', '婚禮佈置': 'Wedding',
    '紀念日': 'Anniversary', '周年紀念': 'Anniversary',
    '企業周年': 'Corporate Anniversary',
    '探病': 'Get Well',
    '開張': 'Grand Opening', '開張花束': 'Grand Opening',
    '喬遷': 'Housewarming',
    '畢業季': 'Graduation', '畢業禮花束': 'Graduation',
    '求婚': 'Proposal',
    '聖誕節': 'Christmas',
    '商務送禮': 'Corporate Gift', '商務花束': 'Corporate Gift', '商務花藝': 'Corporate Gift',
    '酒會花藝': 'Corporate Gift', '高端送禮': 'Corporate Gift', '奢華禮物': 'Corporate Gift',
    '中秋節': 'Mid-Autumn Festival',
    '謝意': 'Thank You', '祝福花束': 'Thank You', '閨蜜贈禮': 'Thank You'
  };

  function mapOccasions(tags) {
    const out = [];
    for (const t of (tags || [])) {
      const occ = OCCASION_MAP[t];
      if (occ && !out.includes(occ)) out.push(occ);
    }
    return out.slice(0, 3).join(', ');
  }

  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/products?is_active=eq.true&select=id,name_zh,name_en,price,sale_price,images,image_url,description,description_en,stock,is_preorder,sku,categories,tags,delivery_days,specs_size,specs_size_en`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
    });
    const products = await res.json();

    const header = 'id,title,description,link,image_link,price,sale_price,availability,availability_date,condition,brand,google_product_category,material,size,occasion,age_group,mpn,item_group_id,custom_label_0,shipping_label';
    const rows = [header];

    for (const p of products) {
      let image = '';
      if (p.images && Array.isArray(p.images) && p.images.length > 0) {
        image = p.images[0];
      } else if (p.image_url) {
        image = p.image_url;
      }
      if (!image) continue;

      const catStr = ((p.categories || []).join(',') + ',' + (p.tags || []).join(','));
      const isDried = /乾花|永生花|Dried|Preserved|Everlasting|家居與空間/.test(catStr);
      const isFresh = /鮮花|Fresh|Same-Day/.test(catStr);

      if (!isDried && !isFresh) continue;

      const feedId = p.sku || `PROD-${p.id}`;
      const title = (isEn ? (p.name_en || p.name_zh) : (p.name_zh || p.name_en) || '').substring(0, 150);
      const desc = (isEn ? (p.description_en || p.description) : (p.description || '')).substring(0, 5000);
      const link = `https://www.royalspl.shop${isEn ? '/en' : ''}/product-detail?id=${p.id}`;
      const price = `${Number(p.price || 0).toFixed(2)} HKD`;
      const salePrice = p.sale_price ? `${Number(p.sale_price).toFixed(2)} HKD` : '';

      const isPreorder = (p.stock === '預訂' || p.is_preorder);
      const avail = isPreorder ? 'preorder' : 'in stock';

      // availability_date 仅对 preorder/backorder 必填；in stock 留空。
      // 格式须为 ISO 8601 带时间与时区（CSV：YYYY-MM-DDThh:mm+0800），纯日期会被 Google 判为缺失。
      let availDate = '';
      if (isPreorder) {
        const days = p.delivery_days || 1;
        const hk = new Date(Date.now() + 8 * 60 * 60 * 1000);
        hk.setUTCDate(hk.getUTCDate() + days);
        const y = hk.getUTCFullYear();
        const mo = String(hk.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(hk.getUTCDate()).padStart(2, '0');
        availDate = `${y}-${mo}-${dd}T13:00+0800`;
      }

      const gpc = '1937';
      const label = isDried ? (isEn ? 'Dried & Preserved Flowers' : '乾花') : (isEn ? 'Fresh Flowers' : '鮮花');
      const material = isDried ? (isEn ? 'Preserved & dried flowers' : '乾花／永生花') : (isEn ? 'Fresh flowers' : '鮮花');
      const size = isEn ? (p.specs_size_en || '') : (p.specs_size || '');
      const occasion = mapOccasions(p.tags);
      // shipping_label：干花全球配送，鲜花香港本地配送
      const shipLabel = isDried ? 'global_shipping' : 'hk_local';

      const csvField = (v) => `"${String(v).replace(/"/g, '""')}"`;
      rows.push([
        csvField(feedId),
        csvField(title),
        csvField(desc),
        csvField(link),
        csvField(image),
        csvField(price),
        csvField(salePrice),
        csvField(avail),
        csvField(availDate),
        csvField('new'),
        csvField('RoyalSpl Florist'),
        csvField(gpc),
        csvField(material),
        csvField(size),
        csvField(occasion),
        csvField('adult'),
        csvField(feedId),
        csvField(feedId),
        csvField(label),
        csvField(shipLabel),
      ].join(','));
    }

    const csv = rows.join('\n');
    return new Response(csv, {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'cache-control': 'public, max-age=3600'
      }
    });
  } catch(e) {
    return new Response(`Error: ${e.message}`, { status: 500 });
  }
}
