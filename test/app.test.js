// End-to-end tests: the handlers of src/app.js against the SDK's fake Gladys,
// with the router replaced by an in-memory transport (no network).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { NETWORK_WIDGET, PRESENCE_HEARTBEAT_MS, TRIGGERS } from '../src/service.js';
import { TomatoError, fetchClients } from '../src/tomato.js';
import { CONFIG, devlistOf } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

const PHONE = ['AA:AA:AA:AA:AA:01', 'alice-phone'];
const LAPTOP = ['AA:AA:AA:AA:AA:02', 'bob-laptop'];
const GUEST = ['CC:CC:CC:CC:CC:01', 'guest'];
const PHONE_ID = 'ext:test-integration:client:aaaaaaaaaa01';
const LAPTOP_ID = 'ext:test-integration:client:aaaaaaaaaa02';
const MINUTE = 60_000;

/**
 * A fake Gladys where the user created the phone and the laptop, and a
 * router whose connected clients and failures the test drives.
 */
async function setup({ config = CONFIG, connected = [PHONE, LAPTOP], devices } = {}) {
  const router = { clients: connected, error: null, requests: 0 };
  const clock = { now: 1_000_000 };
  const gladys = createFakeGladys({
    config,
    devices: devices ?? [
      { name: 'Alice phone', external_id: PHONE_ID, features: [] },
      { name: 'Bob laptop', external_id: LAPTOP_ID, features: [] },
    ],
  });
  const service = registerHandlers(gladys, {
    now: () => clock.now,
    fetch: (cfg) =>
      fetchClients(cfg, {
        request: async () => {
          router.requests += 1;
          if (router.error) throw router.error;
          return { status: 200, text: devlistOf(router.clients) };
        },
      }),
  });
  await gladys.connect();
  // Tests drive the scans themselves.
  service.stop();
  const scan = async (minutes = 1) => {
    clock.now += minutes * MINUTE;
    return service.refresh().catch((err) => err);
  };
  return { gladys, service, router, clock, scan };
}

const eventsOf = (gladys, key) => gladys.fake.sceneEvents.filter((event) => event.key === key);

test('on connection, the router clients are listed in the Discovery screen', async () => {
  const { gladys, router } = await setup({ connected: [PHONE, LAPTOP, GUEST] });
  assert.equal(router.requests, 1);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((device) => device.name),
    ['alice-phone', 'bob-laptop', 'guest'],
  );
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a restart fires no trigger');
});

test('the scan request of the Discovery screen reads the router again', async () => {
  const { gladys, router } = await setup({ connected: [PHONE] });
  router.clients = [PHONE, GUEST];
  await gladys.fake.scanRequest();
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('the presence of the created devices is published while they are seen', async (t) => {
  // publishChangedStates dates its heartbeat with Date.
  t.mock.timers.enable({ apis: ['Date'] });
  const { gladys, scan } = await setup({ connected: [PHONE] });
  const phonePresence = `${PHONE_ID}:presence`;
  assert.equal(gladys.fake.lastState(phonePresence), 1);
  assert.equal(gladys.fake.lastState(`${LAPTOP_ID}:presence`), undefined, 'away: no value');

  // A present device is re-dated once a minute, not at every scan.
  const count = () =>
    gladys.fake.states.filter((s) => s.device_feature_external_id === phonePresence).length;
  t.mock.timers.tick(PRESENCE_HEARTBEAT_MS / 2);
  await scan(0.5);
  assert.equal(count(), 1);
  t.mock.timers.tick(PRESENCE_HEARTBEAT_MS / 2);
  await scan(0.5);
  assert.equal(count(), 2);
});

test('a followed device leaving fires device_disconnected after the away delay', async () => {
  const { gladys, router, scan } = await setup();
  router.clients = [LAPTOP];
  await scan(1);
  assert.equal(eventsOf(gladys, TRIGGERS.DEVICE_DISCONNECTED).length, 0, 'within the delay');
  await scan(2);
  assert.deepEqual(eventsOf(gladys, TRIGGERS.DEVICE_DISCONNECTED), [
    {
      key: TRIGGERS.DEVICE_DISCONNECTED,
      data: { device: PHONE_ID, name: 'Alice phone', mac: 'aa:aa:aa:aa:aa:01', ip: null },
    },
  ]);
});

test('a followed device coming home fires device_connected', async () => {
  const { gladys, router, scan } = await setup({ connected: [LAPTOP] });
  router.clients = [LAPTOP, PHONE];
  await scan();
  assert.deepEqual(eventsOf(gladys, TRIGGERS.DEVICE_CONNECTED), [
    {
      key: TRIGGERS.DEVICE_CONNECTED,
      data: { device: PHONE_ID, name: 'Alice phone', mac: 'aa:aa:aa:aa:aa:01', ip: '192.168.1.21' },
    },
  ]);
  assert.equal(gladys.fake.lastState(`${PHONE_ID}:presence`), 1);
  assert.ok(gladys.fake.widgetRefreshes.includes(NETWORK_WIDGET), 'the widget is nudged');
});

test('an unknown device joining the network fires new_device_connected once', async () => {
  const { gladys, router, scan } = await setup();
  router.clients = [PHONE, LAPTOP, GUEST];
  await scan();
  router.clients = [PHONE, LAPTOP];
  await scan(10);
  router.clients = [PHONE, LAPTOP, GUEST];
  await scan();
  assert.deepEqual(eventsOf(gladys, TRIGGERS.NEW_DEVICE_CONNECTED), [
    {
      key: TRIGGERS.NEW_DEVICE_CONNECTED,
      data: { name: 'guest', mac: 'cc:cc:cc:cc:cc:01', ip: '192.168.1.22' },
    },
  ]);
  assert.equal(eventsOf(gladys, TRIGGERS.DEVICE_CONNECTED).length, 0, 'not a followed device');
});

test('a device created by the user is followed from then on', async () => {
  const { gladys, router, scan } = await setup({ connected: [PHONE, GUEST], devices: [] });
  assert.equal(gladys.fake.states.length, 0);
  const guestId = 'ext:test-integration:client:cccccccccc01';
  await gladys.fake.deviceCreated({ name: 'Guest', external_id: guestId, features: [] });
  assert.equal(gladys.fake.lastState(`${guestId}:presence`), 1, 'published right away');
  router.clients = [PHONE];
  await scan(5);
  assert.equal(eventsOf(gladys, TRIGGERS.DEVICE_DISCONNECTED)[0].data.device, guestId);
});

test('the router going down and back fires router_status_changed', async () => {
  const { gladys, router, scan } = await setup();
  router.error = new TomatoError('unreachable', 'ECONNREFUSED');
  const err = await scan();
  assert.equal(err.code, 'unreachable');
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /injoignable/);
  await scan();
  assert.equal(gladys.fake.connectionStatuses.length, 2, 'reported on changes only');

  router.error = null;
  await scan();
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.deepEqual(
    eventsOf(gladys, TRIGGERS.ROUTER_STATUS_CHANGED).map((event) => event.data),
    [
      { status: 'offline', error: 'unreachable' },
      { status: 'online', error: null },
    ],
  );
  assert.equal(
    eventsOf(gladys, TRIGGERS.DEVICE_DISCONNECTED).length,
    0,
    'an outage is no departure',
  );
});

test('without configuration, the status says what to fill in, and nothing fires', async () => {
  const { gladys, router } = await setup({ config: {} });
  assert.equal(router.requests, 0, 'no request without credentials');
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /http_id/);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('saving the configuration reads the new router', async () => {
  const { gladys, router } = await setup({ config: {} });
  await gladys.fake.configUpdated(CONFIG);
  assert.equal(router.requests, 1);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('every scene event only carries keys its trigger declares', async () => {
  const { gladys, router, scan } = await setup();
  router.clients = [GUEST];
  await scan(5);
  router.clients = [PHONE, GUEST];
  await scan();
  router.error = new TomatoError('timeout', 'timeout');
  await scan();
  const fired = new Set(gladys.fake.sceneEvents.map((event) => event.key));
  assert.deepEqual([...fired].sort(), Object.values(TRIGGERS).sort(), 'every trigger fired');
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
    const declared = [...(trigger.fields ?? []), ...(trigger.variables ?? [])].map((f) => f.key);
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object', `${key}: data.${name} is flat`);
    }
  }
});

test('the router_status_changed filter only offers the statuses the code sends', () => {
  const trigger = manifest.scene_triggers.find((t) => t.key === TRIGGERS.ROUTER_STATUS_CHANGED);
  const options = trigger.fields.find((f) => f.key === 'status').options.map((o) => o.value);
  assert.deepEqual(options.sort(), ['offline', 'online']);
});

test('the test_connection action counts the connected devices', async () => {
  const { gladys, router } = await setup({ connected: [PHONE, LAPTOP, GUEST] });
  const ack = await gladys.fake.action('test_connection');
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.fr, '3 appareils connectés au routeur.');
  router.error = new TomatoError('auth', 'HTTP 401');
  const failed = await gladys.fake.action('test_connection');
  assert.equal(failed.success, false);
  assert.match(failed.error, /username and password/);
});

test('the refresh_devices scene action reads the router and counts', async () => {
  const { gladys, router } = await setup({ connected: [PHONE] });
  router.clients = [PHONE, LAPTOP, GUEST];
  const ack = await gladys.fake.sceneAction('refresh_devices');
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs, { connected_count: 3, present_count: 2 });
  assert.equal(router.requests, 2);
});

test('the check_device scene action tells whether a device is connected', async () => {
  const { gladys } = await setup({ connected: [PHONE] });
  let ack = await gladys.fake.sceneAction('check_device', { device: PHONE_ID });
  assert.deepEqual(ack.data.outputs, { connected: true, ip: '192.168.1.20' });
  ack = await gladys.fake.sceneAction('check_device', { device: LAPTOP_ID });
  assert.deepEqual(ack.data.outputs, { connected: false, ip: '' });
  ack = await gladys.fake.sceneAction('check_device', { device: 'ext:test-integration:x' });
  assert.equal(ack.success, false);
});

test('the scene action outputs match their declaration', async () => {
  const { gladys } = await setup();
  for (const declaration of manifest.scene_actions) {
    const fields = declaration.fields?.length ? { device: PHONE_ID } : {};
    const ack = await gladys.fake.sceneAction(declaration.key, fields);
    assert.equal(ack.success, true, `${declaration.key}: ${ack.error}`);
    const outputs = Object.fromEntries(declaration.outputs.map((o) => [o.key, o.type]));
    assert.deepEqual(Object.keys(ack.data.outputs).sort(), Object.keys(outputs).sort());
    for (const [key, value] of Object.entries(ack.data.outputs)) {
      assert.equal(typeof value, outputs[key], `${declaration.key}.${key}`);
    }
  }
});

test('the network widget shows the router, the count and who is home', async () => {
  const { gladys } = await setup({ connected: [PHONE, GUEST] });
  const ack = await gladys.fake.widgetGet(NETWORK_WIDGET, { language: 'fr' });
  assert.equal(ack.success, true);
  const { content } = ack.data;
  assert.deepEqual(validateWidgetContent(content), [], 'rendered exactly as sent');
  const [connected, home, status] = content.components;
  assert.equal(connected.value, 2);
  assert.equal(home.value, '1/2');
  assert.deepEqual(
    status.items.map((item) => [item.label.en ?? item.label, item.value.en]),
    [
      ['Router', 'Online'],
      ['Alice phone', 'Connected'],
      ['Bob laptop', 'Away'],
    ],
  );
});

test('the widget invites to add devices, and flags a missing configuration', async () => {
  const { gladys } = await setup({ config: {}, devices: [] });
  const { content } = (await gladys.fake.widgetGet(NETWORK_WIDGET)).data;
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[2].items[0].value.en, 'Not configured');
  assert.ok(content.components.some((component) => component.type === 'text'));
});

test('the widget refresh button reads the router and answers a toast', async () => {
  const { gladys, router } = await setup({ connected: [PHONE] });
  const { content } = (await gladys.fake.widgetGet(NETWORK_WIDGET)).data;
  const button = content.components.find((component) => component.type === 'button');
  const ack = await gladys.fake.widgetAction(
    NETWORK_WIDGET,
    button.action.key,
    button.action.params,
  );
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.en, '1 device connected to the router.');
  assert.equal(router.requests, 2);
  const unknown = await gladys.fake.widgetAction(NETWORK_WIDGET, 'nope');
  assert.equal(unknown.success, false);
});

test('concurrent refreshes share one router request', async () => {
  const { service, router } = await setup();
  await Promise.all([service.refresh(), service.refresh(), service.refresh()]);
  assert.equal(router.requests, 2, 'the connection scan, then one shared scan');
});

test('the scan loop reads the router at the configured interval, and stops', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { service, router } = await setup({ config: { ...CONFIG, scan_interval: 30 } });
  service.start();
  t.mock.timers.tick(29_000);
  assert.equal(router.requests, 1);
  t.mock.timers.tick(1_000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(router.requests, 2);
  service.stop();
  t.mock.timers.tick(60_000);
  assert.equal(router.requests, 2);
});
