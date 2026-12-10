// -----------------------------------------------------------------------------
// Device registry.
//
// The Tomato integration publishes a single device type, the network client
// (src/devices/client.js): one device per phone, laptop... connected to the
// router. This module builds the discovery list from a router snapshot.
// -----------------------------------------------------------------------------

import { buildClientDevice } from './client.js';

export {
  CLIENT_TYPE,
  PRESENCE_FEATURE,
  buildClientDevice,
  macOfExternalId,
  trackedClients,
} from './client.js';

/**
 * Discovery payload: every client the router sees right now, sorted by name
 * so the Discovery screen reads like the router's own list.
 *
 * @param {Map<string, object>} clients router snapshot (src/tomato.js toClients)
 */
export function buildDiscoveredDevices(gladys, clients) {
  return [...clients.values()]
    .map((client) => buildClientDevice(gladys, client))
    .sort((a, b) => a.name.localeCompare(b.name));
}
