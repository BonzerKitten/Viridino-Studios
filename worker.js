// viridinostudios.com: the studio's static site (served from this folder by Cloudflare, no code involved) plus the folder /wh,
// which is the game Whistling Hill. The game lives in its own Worker, "whistling-hill" (repo BonzerKitten/Whistling-Hill: web build,
// matchmaking rooms at /ws/*), and this file only forwards /wh/<path> to it as /<path>. Nothing else on the site passes through here.

const GAME_PREFIX = '/wh';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === GAME_PREFIX) {
      // Without the slash the game's own relative links (index.js, index.pck, ...) would point at the site's root.
      return Response.redirect(`${url.origin}${GAME_PREFIX}/${url.search}`, 301);
    }
    if (!url.pathname.startsWith(GAME_PREFIX + '/')) return env.ASSETS.fetch(request); // only reached if run_worker_first is widened

    const inner = new URL(request.url);
    inner.pathname = url.pathname.slice(GAME_PREFIX.length); // "/wh/index.js" -> "/index.js"
    const response = await env.GAME.fetch(new Request(inner, request)); // the Upgrade header of a WebSocket request goes along

    // The game answers some requests with a redirect to a path on its own host ("/index.html" -> "/"): keep it inside /wh.
    const location = response.headers.get('Location');
    if (response.status >= 300 && response.status < 400 && location) {
      const target = new URL(location, inner);
      if (target.host === inner.host) {
        const headers = new Headers(response.headers);
        headers.set('Location', `${url.origin}${GAME_PREFIX}${target.pathname}${target.search}${target.hash}`);
        return new Response(null, { status: response.status, headers });
      }
    }
    return response;
  },
};
