import { fetchPrivacy, injectContainer, fetchSeoOverride, applySeoOverride } from '../_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const origin = new URL(request.url).origin;
  const staticRes = await env.ASSETS.fetch(new URL('/en/privacy.html', origin));
  let html = await staticRes.text();

  try {
    const content = await fetchPrivacy('en');
    if (content) html = injectContainer(html, 'privacyContent', content);
    html = applySeoOverride(html, await fetchSeoOverride('en/privacy.html'));
  } catch (e) {
    console.log('en/privacy SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
