// ===== 轉化漏斗埋點 =====
// 上報 加購 / 進結帳 / 提交訂單 事件到後端，用於本地後台分析轉化漏斗。
// 失敗靜默處理，不影響購物流程。
(function () {
  function readAttribution() {
    try { return (window.RoyalSplAttribution && RoyalSplAttribution.get()) || {}; } catch (e) { return {}; }
  }

  // eventType: add_to_cart | begin_checkout | order_submitted
  // payload: product_id, product_name, variant, quantity, price, order_code, payment_method, total, currency
  function rsTrackEvent(eventType, payload) {
    var attr = readAttribution();
    var body = Object.assign({
      event_type: eventType,
      page_url: window.location.href,
      referrer: document.referrer || '',
      utm_source: attr.utm_source || '',
      utm_medium: attr.utm_medium || '',
      utm_campaign: attr.utm_campaign || '',
      landing_page: attr.landing_page || '',
      gclid: attr.gclid || '',
      fbclid: attr.fbclid || ''
    }, payload || {});

    try {
      fetch('/track-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true
      }).catch(function () {});
    } catch (e) { /* 忽略埋點異常 */ }
  }

  window.rsTrackEvent = rsTrackEvent;
})();
