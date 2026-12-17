// Serves the admin console at admin.keykeepapp.com (a Cloudflare Pages Function; website/_routes.json limits
// which paths run it, so normal pages stay static).
//   admin.keykeepapp.com/        → website/admin.html (the address bar stays on the subdomain)
//   keykeepapp.com/admin(.html)  → 301 to admin.keykeepapp.com
//   keykeepapp.com/legal?doc=privacy → same page, with its own canonical URL so Google indexes it apart from the terms
const ADMIN_HOST = "admin.keykeepapp.com";
const MAIN_HOSTS = ["keykeepapp.com", "www.keykeepapp.com"];

export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (url.hostname === ADMIN_HOST) {
    if (path === "/" || path === "/admin" || path === "/admin.html") {
      // Pages serves admin.html at /admin; fetch it directly so no redirect leaks the main host.
      const page = await env.ASSETS.fetch(new URL("/admin", url), request);
      const res = new Response(page.body, page);
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
      res.headers.set("Cache-Control", "no-store");
      return res;
    }
    // Everything else on the admin host is the site's own files and /api/admin.
    return next();
  }

  if (MAIN_HOSTS.includes(url.hostname) && (path === "/admin" || path === "/admin.html")) {
    return Response.redirect(`https://${ADMIN_HOST}/${url.search}${url.hash}`, 301);
  }

  if (path === "/legal" && url.searchParams.get("doc") === "privacy") {
    const own = "https://keykeepapp.com/legal?doc=privacy";
    return new HTMLRewriter()
      .on('link[rel="canonical"]', { element: el => el.setAttribute("href", own) })
      .on('meta[property="og:url"]', { element: el => el.setAttribute("content", own) })
      .transform(await next());
  }

  return next();
}
