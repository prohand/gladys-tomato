// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  host: '',
  // No manifest default: an empty port means 80, or 443 with HTTPS.
  port: null,
  ssl: false,
  verify_ssl: true,
  username: '',
  password: '',
  http_id: '',
  // Seconds between two reads of the router's device list.
  scan_interval: 30,
  // Seconds a device must stay unseen before it is considered gone: a phone
  // in Wi-Fi sleep drops out of the list for a moment (Home Assistant's
  // `consider_home`, 180 s by default there too).
  consider_home: 180,
  // Also count the hosts of the ARP table (wired devices). Off by default, like
  // Home Assistant, which only tracks the Wi-Fi clients.
  track_wired: false,
};

export const SCAN_INTERVAL_BOUNDS = { min: 10, max: 3600 };
export const CONSIDER_HOME_BOUNDS = { min: 0, max: 3600 };

const toBoolean = (value, fallback) => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return fallback;
};

const toText = (value) => (typeof value === 'string' ? value.trim() : '');

function toBoundedNumber(value, fallback, { min, max }) {
  const number = Number(value);
  if (value === null || value === '' || !Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const ssl = toBoolean(raw.ssl, DEFAULT_CONFIG.ssl);
  // A host typed as a URL ("http://192.168.1.1/") still works.
  const host = toText(raw.host)
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
  const port = toBoundedNumber(raw.port, null, { min: 1, max: 65535 });
  return {
    host,
    port: port ?? (ssl ? 443 : 80),
    ssl,
    verify_ssl: toBoolean(raw.verify_ssl, DEFAULT_CONFIG.verify_ssl),
    username: toText(raw.username),
    // Never trimmed: a password may end with a space.
    password: typeof raw.password === 'string' ? raw.password : '',
    http_id: toText(raw.http_id),
    scan_interval: toBoundedNumber(
      raw.scan_interval,
      DEFAULT_CONFIG.scan_interval,
      SCAN_INTERVAL_BOUNDS,
    ),
    consider_home: toBoundedNumber(
      raw.consider_home,
      DEFAULT_CONFIG.consider_home,
      CONSIDER_HOME_BOUNDS,
    ),
    track_wired: toBoolean(raw.track_wired, DEFAULT_CONFIG.track_wired),
  };
}

/**
 * Identity of the router a configuration points at: when it changes, what
 * was learnt about the previous router no longer applies.
 */
export function routerIdentity(config) {
  return `${config.ssl ? 'https' : 'http'}://${config.host}:${config.port}`;
}
