// Legacy English-only static sitemap (en/sitemap.xml) has been merged into the
// single dynamic sitemap at /sitemap.xml. Redirect old submissions/links there.
export async function onRequest() {
  return Response.redirect('https://www.royalspl.shop/sitemap.xml', 301);
}
