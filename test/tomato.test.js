import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TomatoError,
  buildDevlistRequest,
  fetchClients,
  normalizeMac,
  parseDevlist,
  parseJsLiteral,
  toClients,
} from '../src/tomato.js';
import { normalizeConfig } from '../src/config.js';
import { DEVLIST_RESPONSE, CONFIG } from './fixtures.js';

test('parseJsLiteral reads the literals Tomato writes', () => {
  assert.deepEqual(parseJsLiteral(`[['a','b',-56,1.5],[]]`), [['a', 'b', -56, 1.5], []]);
  assert.deepEqual(parseJsLiteral(`["x", 'it\\'s', '\\x41\\u0042']`), ['x', "it's", 'AB']);
  assert.deepEqual(parseJsLiteral('[true, false, null, ]'), [true, false, null]);
  assert.throws(() => parseJsLiteral("alert('x')"), SyntaxError);
  assert.throws(() => parseJsLiteral("['unterminated]"), SyntaxError);
  assert.throws(() => parseJsLiteral('[1] + 1'), SyntaxError);
});

test('parseDevlist extracts the device lists and ignores the other lines', () => {
  const devlist = parseDevlist(DEVLIST_RESPONSE);
  assert.equal(devlist.wldev.length, 2);
  assert.equal(devlist.dhcpd_lease.length, 3);
  assert.equal(devlist.arplist.length, 4);
});

test('an answer without any device list means a refused http_id', () => {
  assert.throws(
    () => parseDevlist('<html>Invalid ID</html>'),
    (err) => err instanceof TomatoError && err.code === 'invalid_response',
  );
});

test('a malformed device list is an invalid answer, not a crash', () => {
  assert.throws(
    () => parseDevlist("wldev = [['eth1','00:11:22:33:44:55'"),
    (err) => err instanceof TomatoError && err.code === 'invalid_response',
  );
});

test('normalizeMac accepts the usual notations and refuses the rest', () => {
  assert.equal(normalizeMac('AA:BB:CC:DD:EE:FF'), 'aa:bb:cc:dd:ee:ff');
  assert.equal(normalizeMac('aa-bb-cc-dd-ee-ff'), 'aa:bb:cc:dd:ee:ff');
  assert.equal(normalizeMac('aabb.ccdd.eeff'), 'aa:bb:cc:dd:ee:ff');
  assert.equal(normalizeMac('00:00:00:00:00:00'), null, 'incomplete ARP entry');
  assert.equal(normalizeMac('zz:bb:cc:dd:ee:ff'), null);
  assert.equal(normalizeMac('aa:bb:cc'), null);
  assert.equal(normalizeMac(undefined), null);
});

test('toClients keeps the Wi-Fi clients, named from the DHCP leases', () => {
  const clients = toClients(parseDevlist(DEVLIST_RESPONSE));
  assert.deepEqual([...clients.keys()].sort(), ['aa:aa:aa:aa:aa:01', 'aa:aa:aa:aa:aa:02']);
  assert.deepEqual(clients.get('aa:aa:aa:aa:aa:01'), {
    mac: 'aa:aa:aa:aa:aa:01',
    name: "Alice's phone",
    ip: '192.168.1.20',
    wireless: true,
    rssi: -56,
  });
  // A lease without hostname is written '*': no name, the IP from the ARP table.
  assert.equal(clients.get('aa:aa:aa:aa:aa:02').name, null);
  assert.equal(clients.get('aa:aa:aa:aa:aa:02').ip, '192.168.1.21');
});

test('toClients adds the wired hosts of the ARP table on demand', () => {
  const clients = toClients(parseDevlist(DEVLIST_RESPONSE), { trackWired: true });
  assert.ok(clients.has('bb:bb:bb:bb:bb:01'));
  assert.equal(clients.get('bb:bb:bb:bb:bb:01').wireless, false);
  assert.equal(clients.get('bb:bb:bb:bb:bb:01').name, 'nas');
  assert.ok(![...clients.keys()].includes('00:00:00:00:00:00'));
});

test('buildDevlistRequest posts the http_id with basic auth', () => {
  const request = buildDevlistRequest(normalizeConfig(CONFIG));
  assert.equal(request.ssl, false);
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.host, '192.168.1.1');
  assert.equal(request.options.port, 80);
  assert.equal(request.options.path, '/update.cgi');
  assert.equal(request.options.auth, 'admin:p@ss word');
  assert.equal(request.body, '_http_id=TID0123456789abcdef&exec=devlist');
  assert.equal(request.options.headers['Content-Length'], Buffer.byteLength(request.body));
  assert.equal('rejectUnauthorized' in request.options, false);
});

test('buildDevlistRequest follows the HTTPS settings', () => {
  const request = buildDevlistRequest(normalizeConfig({ ...CONFIG, ssl: true, verify_ssl: false }));
  assert.equal(request.ssl, true);
  assert.equal(request.options.port, 443);
  assert.equal(request.options.rejectUnauthorized, false);
});

test('fetchClients reads the router through the transport', async () => {
  const requests = [];
  const clients = await fetchClients(normalizeConfig(CONFIG), {
    request: async (req) => {
      requests.push(req);
      return { status: 200, text: DEVLIST_RESPONSE };
    },
  });
  assert.equal(requests.length, 1);
  assert.equal(clients.size, 2);
});

test('fetchClients maps the router answers to error codes', async () => {
  const config = normalizeConfig(CONFIG);
  const answer = (status, text = '') => ({ request: async () => ({ status, text }) });
  const code = (expected) => (err) => err instanceof TomatoError && err.code === expected;

  await assert.rejects(fetchClients(config, answer(401)), code('auth'));
  await assert.rejects(fetchClients(config, answer(500)), code('http'));
  await assert.rejects(fetchClients(config, answer(200, 'nothing')), code('invalid_response'));
  await assert.rejects(
    fetchClients(normalizeConfig({}), answer(200, DEVLIST_RESPONSE)),
    code('not_configured'),
  );
});

test('the error messages never carry the credentials', async () => {
  const config = normalizeConfig(CONFIG);
  for (const status of [401, 403, 500]) {
    await assert.rejects(
      fetchClients(config, { request: async () => ({ status, text: '' }) }),
      (err) => !err.message.includes(CONFIG.password) && !err.message.includes(CONFIG.http_id),
    );
  }
});
