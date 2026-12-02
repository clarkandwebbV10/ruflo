const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { createRequire } = require('node:module');
const { once } = require('node:events');

const workspace = process.env.MC2_PROXY_TEST_ROOT || path.resolve(__dirname, '..', 'v3', '@claude-flow', 'plugin-agent-federation');
const requireProxy = createRequire(path.join(workspace, 'package.json'));
const { createProxyMiddleware } = requireProxy('http-proxy-middleware');

test('workspace proxy is patched and declares Node 20 compatibility', () => {
  const p = requireProxy('http-proxy-middleware/package.json');
  assert.equal(p.version, '3.0.11');
  assert.equal(p.engines.node, '^14.18.0 || ^16.10.0 || >=18.0.0');
});

test('benign loopback HTTP proxy forwards request', async () => {
  const upstream = http.createServer((req, res) => res.end('mc2-ok'));
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const middleware = createProxyMiddleware({target: 'http://127.0.0.1:' + upstream.address().port});
  const proxy = http.createServer((req, res) => middleware(req, res, () => {res.statusCode=404;res.end();}));
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  try {
    const response = await fetch('http://127.0.0.1:' + proxy.address().port + '/health');
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'mc2-ok');
  } finally {
    proxy.closeAllConnections();
    upstream.closeAllConnections();
    await Promise.all([new Promise(r=>proxy.close(r)),new Promise(r=>upstream.close(r))]);
  }
});
