// -----------------------------------------------------------------------------
// Entry point of the Tomato integration for Gladys.
//
// It only instantiates the SDK, registers the handlers (src/app.js) and
// connects. The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment the supervisor provides,
// and handles the authentication and the reconnections.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { registerHandlers } from './src/app.js';

const gladys = new GladysIntegration();
const service = registerHandlers(gladys);

// SIGTERM/SIGINT from the supervisor: stop the scan loop, disconnect, exit 0.
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  service.stop();
});

logger.info('Starting the Tomato integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
