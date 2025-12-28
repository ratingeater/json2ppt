const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,OPTIONS',
  'Access-Control-Allow-Headers': '*',
};

const isPrivateHostname = (hostname) => {
  const host = String(hostname).toLowerCase();
  if (host === 'localhost') return true;
  if (host.endsWith('.localhost')) return true;
  if (host === '0.0.0.0') return true;
  if (host === '127.0.0.1') return true;
  if (host.startsWith('127.')) return true;

  // Simple IPv4 private range checks (best-effort; no DNS resolution).
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 10) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 169 && b === 254) return true; // link-local
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }

  return false;
};

const withCors = (response) => {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders)) headers.set(k, v);
  // Avoid CORP blocking canvas usage in some browsers
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

const handleOptions = () => new Response(null, { status: 204, headers: corsHeaders });

const badRequest = (message, status = 400) =>
  new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });

const proxyFetch = async (targetUrl, env) => {
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return badRequest('Invalid url');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return badRequest('Only http(s) urls are allowed');
  }

  const allowUnsafe = String(env?.ALLOW_UNSAFE_PROXY ?? '').toLowerCase() === 'true';
  if (!allowUnsafe && isPrivateHostname(parsed.hostname)) {
    return badRequest('Blocked target host', 403);
  }

  const res = await fetch(parsed.toString(), {
    // Let CF cache images; makes repeated exports faster.
    cf: { cacheEverything: true, cacheTtl: 60 * 60 * 24 },
    headers: {
      // Some hosts vary by UA; keep it stable.
      'User-Agent': 'json2ppt-proxy/1.0',
    },
  });

  if (!res.ok) {
    return badRequest(`Upstream error: ${res.status}`, 502);
  }

  const headers = new Headers();
  const contentType = res.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  headers.set('cache-control', 'public, max-age=86400');

  return withCors(new Response(res.body, { status: 200, headers }));
};

const latexUrl = (latex) => {
  const encoded = encodeURIComponent(latex);
  return `https://latex.codecogs.com/png.image?\\dpi{150}\\color{white}${encoded}`;
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return handleOptions();

    if (url.pathname === '/api/health') {
      return new Response('ok', { status: 200, headers: corsHeaders });
    }

    if (url.pathname === '/api/proxy') {
      const target = url.searchParams.get('url');
      if (!target) return badRequest('Missing url');
      return proxyFetch(target, env);
    }

    if (url.pathname === '/api/latex') {
      const latex = url.searchParams.get('latex');
      if (!latex) return badRequest('Missing latex');
      return proxyFetch(latexUrl(latex), env);
    }

    return new Response('Not found', { status: 404 });
  },
};

