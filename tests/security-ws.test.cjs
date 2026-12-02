const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { once } = require('node:events');
const { WebSocket, WebSocketServer } = require('ws');

test('Ruflo lock and installed ws resolve the patched release', () => {
  const lock = JSON.parse(readFileSync(join(__dirname, '..', 'package-lock.json'), 'utf8'));
  assert.equal(lock.packages['node_modules/ws'].version, '8.23.0');
  assert.equal(require('ws/package.json').version, '8.23.0');
});

test('patched ws supports benign loopback messaging and ping/pong', { timeout: 5000 }, async () => {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  let client;
  try {
    await once(server, 'listening');
    const connected = once(server, 'connection');
    client = new WebSocket('ws://127.0.0.1:' + server.address().port);
    await once(client, 'open');
    const [peer] = await connected;
    peer.on('message', message => peer.send(message));
    const reply = once(client, 'message');
    client.send('MC2 benign regression');
    assert.equal(String((await reply)[0]), 'MC2 benign regression');
    const pong = once(client, 'pong');
    client.ping('check');
    assert.equal(String((await pong)[0]), 'check');
  } finally {
    if (client) client.terminate();
    for (const peer of server.clients) peer.terminate();
    await new Promise(resolve => server.close(resolve));
  }
});
