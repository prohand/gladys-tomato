// -----------------------------------------------------------------------------
// SDK wiring: every handler of the integration, registered on a Gladys client
// BEFORE connect(). Kept apart from index.js so the tests run it against the
// SDK's fake Gladys (createFakeGladys), the very same way.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { createTomatoService } from './service.js';
import { macOfExternalId } from './devices/index.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS } from './widgets.js';
import { userError } from './i18n.js';

// Keys of the manifest `actions` (Configuration screen buttons) handled here.
export const MANIFEST_ACTIONS = ['test_connection'];

/**
 * Register the handlers and return the Tomato service.
 *
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {Parameters<typeof createTomatoService>[1]} [deps] injectable router
 *   transport and clock, for the tests
 */
export function registerHandlers(gladys, deps) {
  const service = createTomatoService(gladys, deps);

  // Read the router and list its clients in the Discovery screen. A failure
  // is already reported in the Configuration screen by the service.
  async function discover() {
    try {
      await service.discover();
    } catch (err) {
      logger.warn(`Discovery failed: ${err.message}`);
    }
  }

  // --- Discovery: Gladys asks for the list of devices ------------------------
  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> reading the router');
    await service.discover();
  });

  // --- A device was created: publish its presence now, not at the next scan --
  gladys.onDeviceCreated(async (device) => {
    if (macOfExternalId(gladys, device.external_id)) {
      await service.refresh().catch(() => {});
    }
  });

  // --- Manifest action: the "Test the connection" button ---------------------
  gladys.onAction('test_connection', async () => {
    try {
      return await service.testConnection();
    } catch (err) {
      throw userError(err);
    }
  });

  // --- Scene actions ---------------------------------------------------------
  for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, service }));
  }

  // --- Dashboard widgets -----------------------------------------------------
  for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service }));
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, service }),
    );
  }

  // --- Configuration updated by the user -------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    service.configure(normalizeConfig(newConfig));
    await discover();
  });

  // --- Connection lifecycle --------------------------------------------------
  gladys.on('connected', async () => {
    try {
      service.configure(normalizeConfig(await gladys.getConfig()));
      service.start();
      await discover();
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
    }
  });

  gladys.on('disconnected', () => {
    service.stop();
  });

  return service;
}
