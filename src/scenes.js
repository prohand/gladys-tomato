// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+).
//
// A scene action is an OPERATION a scene author places in a scene, declared
// in the manifest `scene_actions` field and handled here, keyed by the same
// `key`; index.js registers every entry with `gladys.onSceneAction(key, ...)`.
//
//   - `fields` arrive RESOLVED (scene variables substituted, defaults applied,
//     validated by the core); a `"source": "devices"` field is the chosen
//     device external_id;
//   - the resolved object holds the declared `outputs` (scalars only);
//   - throwing fails THIS action only: the scene logs it and continues;
//   - the scan they run may fire the presence triggers: that is the router
//     reporting a real change, not an echo of the action (no loop: a scene
//     started by such a trigger reads a router that has not changed since).
//
// The scene TRIGGERS are fired by the scan loop, see src/service.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { macOfExternalId } from './devices/index.js';
import { userError } from './i18n.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read the router now, instead of waiting for the next scan.
  async refresh_devices(_gladys, { service }) {
    logger.info('Scene action refresh_devices');
    try {
      await service.refresh();
    } catch (err) {
      throw userError(err);
    }
    const { connectedCount, devices } = service.status();
    return {
      connected_count: connectedCount,
      present_count: devices.filter((device) => device.present).length,
    };
  },

  // Is THIS device connected right now? Reads the router first, so the
  // answer does not lag behind by a scan interval.
  async check_device(gladys, { fields, service }) {
    logger.info(`Scene action check_device <- ${fields.device}`);
    const mac = macOfExternalId(gladys, fields.device);
    if (!mac) {
      throw new Error(`Not a Tomato device: ${fields.device}`);
    }
    try {
      await service.refresh();
    } catch (err) {
      throw userError(err);
    }
    const device = service.status().devices.find((entry) => entry.mac === mac);
    return {
      connected: device?.present === true,
      ip: device?.ip ?? '',
    };
  },
};
