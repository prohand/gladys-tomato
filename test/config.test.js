import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, routerIdentity, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG, port: 80 });
});

test('the port defaults to 80, or 443 with HTTPS', () => {
  assert.equal(normalizeConfig({ host: 'router' }).port, 80);
  assert.equal(normalizeConfig({ host: 'router', ssl: true }).port, 443);
  assert.equal(normalizeConfig({ host: 'router', ssl: true, port: 8443 }).port, 8443);
  assert.equal(normalizeConfig({ port: '' }).port, 80, 'an emptied form field');
});

test('normalizeConfig coerces the values coming from a form', () => {
  const config = normalizeConfig({
    host: ' 192.168.1.1 ',
    port: '8080',
    ssl: 'true',
    verify_ssl: 'false',
    username: ' admin ',
    password: ' secret ',
    http_id: ' TID123 ',
    scan_interval: '60',
    consider_home: '0',
    track_wired: 'true',
  });
  assert.deepEqual(config, {
    host: '192.168.1.1',
    port: 8080,
    ssl: true,
    verify_ssl: false,
    username: 'admin',
    password: ' secret ',
    http_id: 'TID123',
    scan_interval: 60,
    consider_home: 0,
    track_wired: true,
  });
});

test('a host typed as a URL is reduced to the host name', () => {
  assert.equal(normalizeConfig({ host: 'http://192.168.1.1/' }).host, '192.168.1.1');
  assert.equal(normalizeConfig({ host: 'https://router.lan/index.asp' }).host, 'router.lan');
});

test('the intervals stay within their bounds', () => {
  assert.equal(normalizeConfig({ scan_interval: 1 }).scan_interval, 10);
  assert.equal(normalizeConfig({ scan_interval: 99999 }).scan_interval, 3600);
  assert.equal(normalizeConfig({ scan_interval: 'abc' }).scan_interval, 30);
  assert.equal(normalizeConfig({ consider_home: -5 }).consider_home, 0);
});

test('the router identity follows the address, port and protocol only', () => {
  const base = normalizeConfig({ host: '192.168.1.1', username: 'a' });
  assert.equal(routerIdentity(base), routerIdentity(normalizeConfig({ host: '192.168.1.1' })));
  assert.notEqual(
    routerIdentity(base),
    routerIdentity(normalizeConfig({ host: '192.168.1.1', ssl: true })),
  );
});
