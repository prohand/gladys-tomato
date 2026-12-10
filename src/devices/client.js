// -----------------------------------------------------------------------------
// Network client: one device of the home network seen by the Tomato router
// (phone, laptop, tablet...), used for presence detection.
//
// Its only feature is a presence sensor, published the way Gladys' own
// presence integrations do (Bluetooth, Netatmo...): a `push` value of 1 each
// time the device is seen, never 0. The core's "check presence" scene action
// reads when the feature was last seen, so a stale value is what "away" means.
// The CONNECTED / DISCONNECTED transitions are scene triggers (see
// src/service.js).
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';

// Device type in the external ids: `ext:<selector>:client:<mac>:presence`.
// Forever: changing it would orphan every created device.
export const CLIENT_TYPE = 'client';
export const PRESENCE_FEATURE = 'presence';

// Device params, refreshed by every discovery (a DHCP address changes).
export const PARAMS = {
  MAC: 'MAC_ADDRESS',
  IP: 'IP_ADDRESS',
  HOSTNAME: 'HOSTNAME',
};

/** The MAC as an id segment: the platform id of the device, lowercase hex. */
export function platformIdOf(mac) {
  return mac.replace(/:/g, '');
}

export function clientIds(gladys, mac) {
  return gladys.externalIds(CLIENT_TYPE, platformIdOf(mac));
}

/** Name shown in the Discovery screen: the DHCP hostname, else the MAC. */
export function defaultName(client) {
  return client.name ?? client.mac.toUpperCase();
}

/**
 * Discovery payload of one client.
 * @param {{ mac: string, name: string|null, ip: string|null, wireless: boolean }} client
 */
export function buildClientDevice(gladys, client) {
  const ids = clientIds(gladys, client.mac);
  const params = [
    { name: PARAMS.MAC, value: client.mac },
    ...(client.ip ? [{ name: PARAMS.IP, value: client.ip }] : []),
    ...(client.name ? [{ name: PARAMS.HOSTNAME, value: client.name }] : []),
  ];
  return {
    name: defaultName(client),
    external_id: ids.device,
    model: client.wireless ? 'Wi-Fi client' : 'Wired client',
    params,
    features: [
      {
        name: 'Presence',
        external_id: ids.feature(PRESENCE_FEATURE),
        category: DEVICE_FEATURE_CATEGORIES.PRESENCE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.PUSH,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/**
 * MAC of a device of this integration, from its external id; `null` for any
 * other external id.
 */
export function macOfExternalId(gladys, externalId) {
  const prefix = gladys.externalId(`${CLIENT_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) return null;
  const hex = externalId.slice(prefix.length).split(':')[0];
  if (!/^[0-9a-f]{12}$/.test(hex)) return null;
  return hex.match(/../g).join(':');
}

/**
 * The client devices the user created in Gladys: the tracked ones.
 * @returns {Map<string, { externalId: string, name: string, featureExternalId: string }>} by MAC
 */
export function trackedClients(gladys) {
  const tracked = new Map();
  for (const device of gladys.devices ?? []) {
    const mac = macOfExternalId(gladys, device.external_id);
    if (!mac) continue;
    tracked.set(mac, {
      externalId: device.external_id,
      name: device.name || mac.toUpperCase(),
      featureExternalId: clientIds(gladys, mac).feature(PRESENCE_FEATURE),
    });
  }
  return tracked;
}
