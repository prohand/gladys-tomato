// -----------------------------------------------------------------------------
// Tomato service: the scan loop between the router and Gladys.
//
// Every `scan_interval` seconds, one `update.cgi` request lists the clients of
// the router; the service then:
//   - publishes the presence of the devices the user created (a `push` value
//     of 1 while seen, see src/devices/client.js);
//   - fires the scene triggers on the transitions (device connected,
//     disconnected after `consider_home`, unknown device joined, router
//     online/offline);
//   - reports the router link in the Configuration screen
//     (setConnectionStatus) and nudges the dashboard widget.
//
// One request serves every device: there is no per-device `onPoll`.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { DEFAULT_CONFIG, normalizeConfig, routerIdentity } from './config.js';
import { fetchClients } from './tomato.js';
import { PresenceTracker } from './tracker.js';
import { buildDiscoveredDevices, trackedClients } from './devices/index.js';
import { defaultName } from './devices/client.js';
import { connectedMessage, errorMessage } from './i18n.js';

const logger = createLogger({ name: 'tomato' });

// Scene trigger keys, as declared in the manifest `scene_triggers`. Forever.
export const TRIGGERS = {
  DEVICE_CONNECTED: 'device_connected',
  DEVICE_DISCONNECTED: 'device_disconnected',
  NEW_DEVICE_CONNECTED: 'new_device_connected',
  ROUTER_STATUS_CHANGED: 'router_status_changed',
};

export const ROUTER_STATUS = { ONLINE: 'online', OFFLINE: 'offline' };

// Widget refreshed after a scan that changed something (src/widgets.js).
export const NETWORK_WIDGET = 'network_overview';

// A present device gets a fresh `1` once a minute at most: enough for the
// core's "check presence" action, far below the 300 states/minute limit.
export const PRESENCE_HEARTBEAT_MS = 60_000;

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ fetch?: typeof fetchClients, now?: () => number }} [deps]
 */
export function createTomatoService(gladys, { fetch = fetchClients, now = Date.now } = {}) {
  let config = normalizeConfig(DEFAULT_CONFIG);
  let tracker = new PresenceTracker();
  // Last successful snapshot of the router.
  let snapshot = { clients: new Map(), at: null };
  // null until the first scan, then ROUTER_STATUS.ONLINE / OFFLINE.
  let routerStatus = null;
  let lastError = null;
  // Last connection status sent to Gladys, so it is sent on changes only.
  let reportedStatus = null;
  let inFlight = null;
  let timer = null;
  let running = false;

  async function reportStatus(connected, err) {
    const key = connected ? 'ok' : (err?.code ?? 'error');
    if (key === reportedStatus) return;
    reportedStatus = key;
    try {
      await (connected
        ? gladys.setConnectionStatus(true)
        : gladys.setConnectionStatus(false, errorMessage(err)));
    } catch (statusErr) {
      reportedStatus = null;
      logger.warn('Cannot report the connection status', statusErr);
    }
  }

  async function fireEvent(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      // An event is best effort: the states stay the source of truth.
      logger.warn(`Cannot fire the ${key} scene trigger`, err);
    }
  }

  async function setRouterStatus(status, err) {
    const previous = routerStatus;
    routerStatus = status;
    lastError = err ?? null;
    if (previous !== null && previous !== status) {
      logger.info(`Router ${status}`);
      await fireEvent(TRIGGERS.ROUTER_STATUS_CHANGED, {
        status,
        error: err?.code ?? null,
      });
    }
  }

  function clientData(mac, tracked) {
    const client = snapshot.clients.get(mac);
    const device = tracked.get(mac);
    return {
      name: device?.name ?? (client ? defaultName(client) : mac.toUpperCase()),
      mac,
      ip: client?.ip ?? null,
    };
  }

  async function scan() {
    let clients;
    try {
      clients = await fetch(config);
    } catch (err) {
      if (lastError?.code !== err.code || routerStatus !== ROUTER_STATUS.OFFLINE) {
        logger.warn(`Router scan failed: ${err.message}`);
      }
      // A router that is not configured yet is not "offline": no trigger.
      if (err.code === 'not_configured') {
        lastError = err;
      } else {
        await setRouterStatus(ROUTER_STATUS.OFFLINE, err);
      }
      await reportStatus(false, err);
      gladys.requestWidgetRefresh(NETWORK_WIDGET);
      throw err;
    }

    const at = now();
    const previousCount = snapshot.clients.size;
    snapshot = { clients, at };
    const tracked = trackedClients(gladys);
    const changes = tracker.update(clients.keys(), tracked.keys(), at, config.consider_home * 1000);

    await setRouterStatus(ROUTER_STATUS.ONLINE);
    await reportStatus(true);

    // Presence of the created devices: a `1` while seen (heartbeat), none
    // while away — the absence of fresh values IS the "away" signal.
    const states = [...tracked]
      .filter(([mac]) => tracker.isPresent(mac))
      .map(([, device]) => ({ device_feature_external_id: device.featureExternalId, state: 1 }));
    if (states.length > 0) {
      try {
        await gladys.publishChangedStates(states, { heartbeat: PRESENCE_HEARTBEAT_MS });
      } catch (err) {
        logger.warn('Cannot publish the presence states', err);
      }
    }

    for (const mac of changes.connected) {
      if (tracked.has(mac)) {
        await fireEvent(TRIGGERS.DEVICE_CONNECTED, {
          device: tracked.get(mac).externalId,
          ...clientData(mac, tracked),
        });
      }
    }
    for (const mac of changes.disconnected) {
      if (tracked.has(mac)) {
        await fireEvent(TRIGGERS.DEVICE_DISCONNECTED, {
          device: tracked.get(mac).externalId,
          ...clientData(mac, tracked),
        });
      }
    }
    for (const mac of changes.newcomers) {
      if (!tracked.has(mac)) {
        await fireEvent(TRIGGERS.NEW_DEVICE_CONNECTED, clientData(mac, tracked));
      }
    }

    const changed =
      changes.connected.length + changes.disconnected.length + changes.newcomers.length > 0;
    if (changed || previousCount !== clients.size) {
      gladys.requestWidgetRefresh(NETWORK_WIDGET);
    }
    return snapshot;
  }

  /**
   * Read the router now. Concurrent callers (the loop, a scene action, the
   * widget button) share the same request. Rejects with a TomatoError.
   */
  function refresh() {
    if (!inFlight) {
      inFlight = scan().finally(() => {
        inFlight = null;
      });
    }
    return inFlight;
  }

  function schedule() {
    clearTimeout(timer);
    if (!running) return;
    timer = setTimeout(async () => {
      try {
        await refresh();
      } catch {
        // Already logged and reported by scan(); the loop goes on.
      }
      schedule();
    }, config.scan_interval * 1000);
    timer.unref?.();
  }

  return {
    /** Apply a (normalized) configuration; a new router starts afresh. */
    configure(newConfig) {
      if (routerIdentity(newConfig) !== routerIdentity(config)) {
        tracker = new PresenceTracker();
        snapshot = { clients: new Map(), at: null };
        routerStatus = null;
      }
      config = newConfig;
      // Credentials may have changed: report the next outcome again.
      reportedStatus = null;
      schedule();
    },

    get config() {
      return config;
    },

    /** Start the scan loop (the first scan is up to the caller). */
    start() {
      running = true;
      reportedStatus = null;
      schedule();
    },

    stop() {
      running = false;
      clearTimeout(timer);
      timer = null;
    },

    refresh,

    /** Scan, then publish every client seen in the Discovery screen. */
    async discover() {
      const { clients } = await refresh();
      await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, clients));
      return clients;
    },

    /** Handler of the `test_connection` manifest action. */
    async testConnection() {
      const { clients } = await refresh();
      return connectedMessage(clients.size);
    },

    /**
     * What the widget and the scene actions read, without a request.
     * `devices` lists the tracked devices with their presence.
     */
    status() {
      const tracked = trackedClients(gladys);
      const devices = [...tracked].map(([mac, device]) => ({
        mac,
        externalId: device.externalId,
        name: device.name,
        present: tracker.isPresent(mac) === true,
        ip: snapshot.clients.get(mac)?.ip ?? null,
        lastSeen: tracker.lastSeen(mac),
      }));
      return {
        configured: lastError?.code !== 'not_configured',
        routerStatus,
        error: lastError,
        connectedCount: snapshot.clients.size,
        lastScan: snapshot.at,
        devices,
      };
    },
  };
}
