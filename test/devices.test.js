import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildClientDevice,
  buildDiscoveredDevices,
  macOfExternalId,
  trackedClients,
} from '../src/devices/index.js';
import { toClients, parseDevlist } from '../src/tomato.js';
import { DEVLIST_RESPONSE } from './fixtures.js';

const clients = toClients(parseDevlist(DEVLIST_RESPONSE), { trackWired: true });

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API does: external_id
  // prefix, known category/type/unit, and the NOT NULL feature columns.
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, clients));
  assert.equal(gladys.fake.discoveredDevices.length, clients.size);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, clients)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('a client is a presence sensor keyed by its MAC address', () => {
  const gladys = createFakeGladys();
  const device = buildClientDevice(gladys, clients.get('aa:aa:aa:aa:aa:01'));
  // External ids are forever: the MAC is the platform id, never the name.
  assert.equal(device.external_id, 'ext:test-integration:client:aaaaaaaaaa01');
  assert.equal(device.name, "Alice's phone");
  assert.equal(device.poll_frequency, undefined, 'one router request serves every device');
  const [presence] = device.features;
  assert.equal(presence.external_id, 'ext:test-integration:client:aaaaaaaaaa01:presence');
  assert.equal(presence.category, DEVICE_FEATURE_CATEGORIES.PRESENCE_SENSOR);
  assert.equal(presence.type, DEVICE_FEATURE_TYPES.SENSOR.PUSH);
  assert.equal(presence.read_only, true);
  assert.deepEqual(device.params, [
    { name: 'MAC_ADDRESS', value: 'aa:aa:aa:aa:aa:01' },
    { name: 'IP_ADDRESS', value: '192.168.1.20' },
    { name: 'HOSTNAME', value: "Alice's phone" },
  ]);
});

test('a client without hostname is named after its MAC', () => {
  const gladys = createFakeGladys();
  const device = buildClientDevice(gladys, clients.get('aa:aa:aa:aa:aa:02'));
  assert.equal(device.name, 'AA:AA:AA:AA:AA:02');
  assert.ok(!device.params.some((param) => param.name === 'HOSTNAME'));
});

test('the discovery list is sorted by name', () => {
  const gladys = createFakeGladys();
  const names = buildDiscoveredDevices(gladys, clients).map((device) => device.name);
  assert.deepEqual(
    names,
    [...names].sort((a, b) => a.localeCompare(b)),
  );
});

test('macOfExternalId reads back the MAC of our devices only', () => {
  const gladys = createFakeGladys();
  assert.equal(
    macOfExternalId(gladys, 'ext:test-integration:client:aaaaaaaaaa01'),
    'aa:aa:aa:aa:aa:01',
  );
  assert.equal(
    macOfExternalId(gladys, 'ext:test-integration:client:aaaaaaaaaa01:presence'),
    'aa:aa:aa:aa:aa:01',
  );
  assert.equal(macOfExternalId(gladys, 'ext:other:client:aaaaaaaaaa01'), null);
  assert.equal(macOfExternalId(gladys, 'ext:test-integration:client:nope'), null);
  assert.equal(macOfExternalId(gladys, undefined), null);
});

test('trackedClients lists the devices created in Gladys', async () => {
  const gladys = createFakeGladys({
    devices: [
      { name: 'Phone', external_id: 'ext:test-integration:client:aaaaaaaaaa01', features: [] },
      { name: 'Other', external_id: 'ext:test-integration:other', features: [] },
    ],
  });
  await gladys.connect();
  const tracked = trackedClients(gladys);
  assert.deepEqual([...tracked.keys()], ['aa:aa:aa:aa:aa:01']);
  assert.equal(tracked.get('aa:aa:aa:aa:aa:01').name, 'Phone');
});
