// 轉化漏斗事件 Function：接收 加購 / 進結帳 / 提交訂單 事件，解析 IP 與地理位置後寫入 visitor_logs。
// 事件記錄以 page_url 前綴 `__event__/` 與普通頁面瀏覽記錄區分，後台漏斗分析按此前綴過濾。
const SUPABASE_URL = 'https://gefqlrmozxbgfhxgngtg.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZnFscm1venhiZ2ZoeGduZ3RnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyOTI0MDQsImV4cCI6MjEwMTg2ODQwNH0.oH0fI1xpKn6arQlpvznrXXMMWsD1ZxNazRP4LZeZ68Y';

const ADMIN_COOKIE_NAME = 'rs_admin_visitor';
const ALLOWED_EVENTS = ['add_to_cart', 'begin_checkout', 'order_submitted'];

export async function onRequestPost(context) {
  const { request } = context;

  try {
    const body = await request.json();
    const eventType = ALLOWED_EVENTS.indexOf(body.event_type) !== -1 ? body.event_type : 'unknown';

    // 管理員瀏覽器標記 Cookie：不計入漏斗事件
    const cookieHeader = request.headers.get('cookie') || '';
    if (cookieHeader.split(';').some(c => c.trim().startsWith(ADMIN_COOKIE_NAME + '='))) {
      return new Response(JSON.stringify({ success: true, excluded: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    // 真實 IP
    const ip = request.headers.get('cf-connecting-ip')
      || request.headers.get('x-forwarded-for')?.split(',')[0].trim()
      || '';
    if (!ip) {
      return new Response(JSON.stringify({ success: false, error: '無法獲取IP' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    const userAgent = request.headers.get('user-agent') || '';

    // IP 地理位置
    let country = '', region = '', city = '';
    try {
      const geoResponse = await fetch(`http://ip-api.com/json/${ip}?fields=country,regionName,city,status`, { method: 'GET' });
      const geoData = await geoResponse.json();
      if (geoData.status === 'success') {
        country = geoData.country || '';
        region = geoData.regionName || '';
        city = geoData.city || '';
      }
    } catch (geoError) {
      console.error('IP地理解析失敗:', geoError);
    }

    // 新老訪客（按 IP 是否曾記錄過）
    let isNewVisitor = false;
    try {
      const checkResponse = await fetch(`${SUPABASE_URL}/rest/v1/visitor_logs?ip=eq.${encodeURIComponent(ip)}&select=id&limit=1`, {
        method: 'GET',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        }
      });
      const checkData = await checkResponse.json();
      isNewVisitor = (!checkData || checkData.length === 0);
    } catch (checkError) {
      console.error('檢查新老訪客失敗:', checkError);
    }

    // 歸因串寫入 referrer 欄位；商品/訂單結構化資訊寫入 user_agent 欄位
    const attributionRef = [
      body.traffic_source || '',
      body.utm_source || '',
      body.landing_page || ''
    ].filter(Boolean).join(' | ');

    const detail = {
      product_id: body.product_id != null ? body.product_id : '',
      product_name: body.product_name || '',
      variant: body.variant || '',
      quantity: body.quantity != null ? body.quantity : '',
      price: body.price != null ? body.price : '',
      total: body.total != null ? body.total : '',
      payment_method: body.payment_method || '',
      order_code: body.order_code || '',
      currency: body.currency || '',
      referrer: body.referrer || '',
      utm_source: body.utm_source || '',
      utm_medium: body.utm_medium || '',
      utm_campaign: body.utm_campaign || '',
      gclid: body.gclid || '',
      fbclid: body.fbclid || ''
    };

    const insertResponse = await fetch(`${SUPABASE_URL}/rest/v1/visitor_logs`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({
        ip: ip,
        country: country,
        region: region,
        city: city,
        page_url: `__event__/${eventType}`,
        page_title: body.product_name || body.order_code || '',
        referrer: attributionRef,
        is_new_visitor: isNewVisitor,
        user_agent: JSON.stringify(detail)
      })
    });

    if (!insertResponse.ok) {
      const errorText = await insertResponse.text();
      console.error('事件寫入失敗:', errorText);
      return new Response(JSON.stringify({ success: false, error: '事件寫入失敗' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    return new Response(JSON.stringify({
      success: true,
      ip: ip,
      country: country,
      event_type: eventType
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });

  } catch (error) {
    console.error('漏斗事件追蹤錯誤:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }
}

export async function onRequestOptions(context) {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}
