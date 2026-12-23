import { fetchShippingZones, buildShippingTable, injectContainer } from '../_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const origin = new URL(request.url).origin;
  const staticRes = await env.ASSETS.fetch(new URL('/en/delivery.html', origin));
  let html = await staticRes.text();

  try {
    const zones = await fetchShippingZones();
    html = injectContainer(html, 'globalZoneTable', buildShippingTable(zones, 'en'));
  } catch (e) {
    console.log('en/delivery SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
