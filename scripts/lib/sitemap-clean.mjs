// The host serves every page at its extensionless address and answers the
// .html form with a redirect, so a sitemap that lists .html invites a crawler
// to a redirect. Machine-readable files (JSON, text) are not pages and are
// advertised elsewhere (robots.txt, llms.txt, agents.json), so they are left
// out of the crawl invitation. The source sitemap keeps the .html form because
// each entry's lastmod is derived from that source file's history.
export function cleanSitemap(xml) {
  return String(xml)
    .replace(/^[ \t]*<url><loc>[^<]+\.(?:json|txt)<\/loc>.*<\/url>[ \t]*\r?\n/gm, "")
    .replace(/<loc>([^<]+?)\.html<\/loc>/g, "<loc>$1</loc>");
}
