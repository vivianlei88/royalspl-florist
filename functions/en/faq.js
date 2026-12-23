import { fetchFaqs, buildFaqCards, injectContainer, fetchSeoOverride, applySeoOverride } from '../_lib.js';

export async function onRequest(context) {
  const { request, env } = context;
  const origin = new URL(request.url).origin;
  const staticRes = await env.ASSETS.fetch(new URL('/en/faq.html', origin));
  let html = await staticRes.text();

  try {
    const faqs = await fetchFaqs('en');
    html = injectContainer(html, 'faqList', buildFaqCards(faqs));
    html = applySeoOverride(html, await fetchSeoOverride('en/faq.html'));
  } catch (e) {
    console.log('en/faq SSR error:', e);
  }

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
  });
}
