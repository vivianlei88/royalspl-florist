import { fetchFaqs, buildFaqCards, injectContainer, fetchSeoOverride, applySeoOverride } from './_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const origin = new URL(request.url).origin;
  const staticRes = await env.ASSETS.fetch(new URL('/faq.html', origin));
  let html = await staticRes.text();

  try {
    const faqs = await fetchFaqs('zh');
    html = injectContainer(html, 'faqList', buildFaqCards(faqs));
    html = applySeoOverride(html, await fetchSeoOverride('faq.html'));
  } catch (e) {
    console.log('faq SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
