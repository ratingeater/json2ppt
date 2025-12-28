import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Miniflare } from 'miniflare';

const ONE_BY_ONE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=';

const startLocalServer = async () => {
  const png = Buffer.from(ONE_BY_ONE_PNG_BASE64, 'base64');
  const server = createServer((req, res) => {
    if (req.url === '/img.png') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'image/png');
      res.end(png);
      return;
    }
    res.statusCode = 404;
    res.end('not found');
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to start local server');
  return { server, port: address.port };
};

const run = async () => {
  const { server, port } = await startLocalServer();
  const targetUrl = `http://127.0.0.1:${port}/img.png`;

  try {
    // With unsafe proxy enabled (for local test)
    const mf = new Miniflare({
      scriptPath: 'worker/index.js',
      modules: true,
      bindings: { ALLOW_UNSAFE_PROXY: 'true' },
    });

    const health = await mf.dispatchFetch('http://localhost/api/health');
    assert.equal(health.status, 200);
    assert.equal(await health.text(), 'ok');

    const proxied = await mf.dispatchFetch(`http://localhost/api/proxy?url=${encodeURIComponent(targetUrl)}`);
    assert.equal(proxied.status, 200);
    assert.equal(proxied.headers.get('access-control-allow-origin'), '*');
    assert.equal(proxied.headers.get('content-type'), 'image/png');
    const bytes = new Uint8Array(await proxied.arrayBuffer());
    assert.ok(bytes.length > 10);

    await mf.dispose();

    // With unsafe proxy disabled, localhost should be blocked.
    const mfSafe = new Miniflare({
      scriptPath: 'worker/index.js',
      modules: true,
      bindings: { ALLOW_UNSAFE_PROXY: 'false' },
    });

    const blocked = await mfSafe.dispatchFetch(`http://localhost/api/proxy?url=${encodeURIComponent(targetUrl)}`);
    assert.equal(blocked.status, 403);
    await mfSafe.dispose();
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
