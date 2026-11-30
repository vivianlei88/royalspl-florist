// ===== 英文站標籤 URL slug 映射（中文 tag ↔ 英文 kebab slug）=====
// 中文站仍直接使用中文 tag；本腳本僅供 /en/ 頁面生成與解析英文 slug 連結。
(function () {
  var TAG_SLUG = {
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
  var SLUG_TAG = {};
  Object.keys(TAG_SLUG).forEach(function (zh) { SLUG_TAG[TAG_SLUG[zh]] = zh; });

  window.tagToSlug = function (zh) { return TAG_SLUG[zh] || encodeURIComponent(zh); };
  window.slugToTag = function (slug) { return SLUG_TAG[slug] || slug; };
})();
