import { createFreebuffAuth } from '@freebuff/auth';

let auth;
let app;

function setup(env) {
  auth ??= createFreebuffAuth({
    clientId: env.FREEBUFF_CLIENT_ID,
    issuer: env.FREEBUFF_ISSUER,
    baseUrl: env.APP_ORIGIN,
  });
  app ??= auth.wrap(async (request, env) => {
    const url = new URL(request.url);
    if (url.pathname === '/.well-known/assetlinks.json') {
      return new Response(JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'site.freebuff.curioread_lraa1z.twa', sha256_cert_fingerprints: ['28:32:6D:D8:95:AC:18:2B:B0:39:8F:E9:EA:97:E3:C4:3B:5F:F4:AE:B6:D7:81:40:06:97:E0:8C:E1:C7:CF:30'] } }]), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });
    }
    if (url.pathname === '/api/me') {
      const user = await auth.getUser(request);
      if (!user) return Response.json({ error: 'Sign in required' }, { status: 401 });
      return Response.json({ user }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    return env.ASSETS.fetch(request);
  });
  return app;
}

export default {
  fetch(request, env) {
    return setup(env)(request, env);
  },
};
