// -----------------------------------------------------------------------------
// Tomato router driver (local HTTP).
//
// Tomato (and its forks FreshTomato, AdvancedTomato, Tomato by Shibby) serves
// the "Device List" page data on `POST /update.cgi` with `exec=devlist`. The
// request is protected twice: HTTP Basic auth (the web interface login) and
// the `_http_id` anti-CSRF token found in the page source (`TID...`).
//
// The answer is not JSON but a JavaScript snippet, one assignment per line:
//
//   arplist = [['192.168.1.20','00:11:22:33:44:55','br0'],...];
//   wldev = [['eth1','00:11:22:33:44:55',-56,...],...];
//   dhcpd_lease = [['phone','192.168.1.20','00:11:22:33:44:55','1 day, 02:00:00'],...];
//
// `wldev` lists the associated Wi-Fi clients (what Home Assistant tracks),
// `dhcpd_lease` gives their hostname, `arplist` the wired and wireless hosts
// the router talked to recently. The values are parsed with a small literal
// parser (never `eval`): a hostname may hold a quote, and the router is not
// trusted code.
// -----------------------------------------------------------------------------

import http from 'node:http';
import https from 'node:https';

// Keys of the devlist answer this integration reads.
export const DEVLIST_KEYS = ['wldev', 'dhcpd_lease', 'arplist'];

// Home Assistant waits 60 s; the scene actions and the configuration button
// wait 30 s at most, so give up well before.
export const REQUEST_TIMEOUT_MS = 15_000;

// Bounded answer: a router lists a few hundred clients at most.
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

/**
 * Error of the router link, carrying a stable `code` the rest of the
 * integration turns into a localized message (see src/i18n.js).
 *   not_configured | auth | unreachable | timeout | http | invalid_response
 */
export class TomatoError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'TomatoError';
    this.code = code;
  }
}

// --- JavaScript literal parser -------------------------------------------------

/**
 * Parse ONE JavaScript literal made of arrays, quoted strings, numbers,
 * `true`, `false` and `null` — the only shapes Tomato writes in a devlist.
 * Throws on anything else (a function call, an expression...).
 */
export function parseJsLiteral(source) {
  let pos = 0;

  const fail = (what) => {
    throw new SyntaxError(`${what} at position ${pos}`);
  };
  const skipSpaces = () => {
    while (pos < source.length && /\s/.test(source[pos])) pos += 1;
  };

  function parseString() {
    const quote = source[pos];
    pos += 1;
    let out = '';
    while (pos < source.length) {
      const char = source[pos];
      if (char === quote) {
        pos += 1;
        return out;
      }
      if (char === '\\') {
        const next = source[pos + 1];
        if (next === 'x' || next === 'u') {
          const length = next === 'x' ? 2 : 4;
          const hex = source.slice(pos + 2, pos + 2 + length);
          if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length !== length) fail('Invalid escape');
          out += String.fromCharCode(parseInt(hex, 16));
          pos += 2 + length;
        } else {
          const escapes = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' };
          out += escapes[next] ?? next ?? '';
          pos += 2;
        }
      } else {
        out += char;
        pos += 1;
      }
    }
    return fail('Unterminated string');
  }

  function parseValue() {
    skipSpaces();
    const char = source[pos];
    if (char === '[') {
      pos += 1;
      const items = [];
      skipSpaces();
      while (source[pos] !== ']') {
        items.push(parseValue());
        skipSpaces();
        if (source[pos] === ',') {
          pos += 1;
          skipSpaces();
        } else if (source[pos] !== ']') {
          fail('Expected , or ]');
        }
      }
      pos += 1;
      return items;
    }
    if (char === "'" || char === '"') return parseString();
    const number = /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(source.slice(pos));
    if (number) {
      pos += number[0].length;
      return Number(number[0]);
    }
    for (const [word, value] of [
      ['true', true],
      ['false', false],
      ['null', null],
    ]) {
      if (source.startsWith(word, pos)) {
        pos += word.length;
        return value;
      }
    }
    return fail('Unexpected token');
  }

  const value = parseValue();
  skipSpaces();
  if (pos !== source.length) fail('Unexpected trailing characters');
  return value;
}

/**
 * Extract the devlist keys from the raw `update.cgi` answer.
 * Lines this integration does not need (`dhcpd_static = '...'.split('>')`,
 * `wlnoise`...) are ignored, even when they are not plain literals.
 *
 * @returns {{ wldev: unknown[][], dhcpd_lease: unknown[][], arplist: unknown[][] }}
 */
export function parseDevlist(text) {
  const result = {};
  for (const line of String(text).split(/\r?\n/)) {
    const match = /^\s*(\w+)\s*=\s*(.*?)\s*;?\s*$/.exec(line);
    if (!match || !DEVLIST_KEYS.includes(match[1])) continue;
    let value;
    try {
      value = parseJsLiteral(match[2]);
    } catch (err) {
      throw new TomatoError('invalid_response', `Cannot read "${match[1]}": ${err.message}`, {
        cause: err,
      });
    }
    result[match[1]] = Array.isArray(value) ? value.filter(Array.isArray) : [];
  }
  // A wrong `_http_id` gets an answer without any device list: without both
  // lists nothing tells "no client" from "refused", so call it refused.
  if (result.wldev === undefined && result.arplist === undefined) {
    throw new TomatoError('invalid_response', 'The answer holds no device list');
  }
  return { wldev: [], dhcpd_lease: [], arplist: [], ...result };
}

// --- Clients -------------------------------------------------------------------

/**
 * Normalize a MAC address to `aa:bb:cc:dd:ee:ff`; `null` when it is not one,
 * or is the all-zero address of an incomplete ARP entry.
 */
export function normalizeMac(value) {
  if (typeof value !== 'string') return null;
  const hex = value.toLowerCase().replace(/[^0-9a-f]/g, '');
  if (hex.length !== 12 || /^0+$/.test(hex) || value.replace(/[\s:.-]/g, '').length !== 12) {
    return null;
  }
  return hex.match(/../g).join(':');
}

const cleanText = (value) => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  // Tomato writes '*' for a lease without hostname.
  return text === '' || text === '*' ? null : text;
};

/**
 * Turn a parsed devlist into the clients connected to the router, keyed by
 * MAC. A client is connected when it is associated in Wi-Fi (`wldev`), or —
 * with `trackWired` — when it shows in the ARP table (wired hosts).
 *
 * @returns {Map<string, { mac: string, name: string|null, ip: string|null,
 *   wireless: boolean, rssi: number|null }>}
 */
export function toClients(devlist, { trackWired = false } = {}) {
  const leases = new Map();
  for (const [name, ip, mac] of devlist.dhcpd_lease) {
    const key = normalizeMac(mac);
    if (key) leases.set(key, { name: cleanText(name), ip: cleanText(ip) });
  }
  const arp = new Map();
  for (const [ip, mac] of devlist.arplist) {
    const key = normalizeMac(mac);
    if (key) arp.set(key, cleanText(ip));
  }

  const clients = new Map();
  const add = (mac, wireless, rssi) => {
    const lease = leases.get(mac);
    clients.set(mac, {
      mac,
      name: lease?.name ?? null,
      ip: lease?.ip ?? arp.get(mac) ?? null,
      wireless,
      rssi: Number.isFinite(rssi) ? rssi : null,
    });
  };
  for (const [, mac, rssi] of devlist.wldev) {
    const key = normalizeMac(mac);
    if (key && !clients.has(key)) add(key, true, rssi);
  }
  if (trackWired) {
    for (const mac of arp.keys()) {
      if (!clients.has(mac)) add(mac, false, null);
    }
  }
  return clients;
}

// --- HTTP ------------------------------------------------------------------------

/**
 * Build the `update.cgi` request from the configuration. Pure: tested
 * without network.
 */
export function buildDevlistRequest(config) {
  const body = new URLSearchParams({ _http_id: config.http_id, exec: 'devlist' }).toString();
  return {
    ssl: config.ssl,
    options: {
      method: 'POST',
      host: config.host,
      port: config.port,
      path: '/update.cgi',
      auth: `${config.username}:${config.password}`,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body),
      },
      // Most routers serve a self-signed certificate: the user opts out.
      ...(config.ssl ? { rejectUnauthorized: config.verify_ssl } : {}),
    },
    body,
  };
}

/**
 * Default transport: one HTTP(S) request with node:http, resolved as
 * `{ status, text }`. Network failures reject with a TomatoError.
 */
export function httpRequest({ ssl, options, body }, { timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const client = ssl ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.request({ ...options, timeout: timeoutMs }, (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_RESPONSE_BYTES) {
          req.destroy(new TomatoError('invalid_response', 'The answer is too large'));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () =>
        resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }),
      );
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new TomatoError('timeout', 'The router did not answer')));
    req.on('error', (err) =>
      reject(
        err instanceof TomatoError
          ? err
          : // The message names the host and the system error, never the credentials.
            new TomatoError('unreachable', `Cannot reach the router: ${err.code ?? err.message}`, {
              cause: err,
            }),
      ),
    );
    req.end(body);
  });
}

/**
 * Read the clients connected to the router.
 *
 * @param {object} config normalized configuration (src/config.js)
 * @param {{ request?: typeof httpRequest }} [deps] injectable transport
 */
export async function fetchClients(config, { request = httpRequest } = {}) {
  const missing = ['host', 'username', 'password', 'http_id'].filter((key) => !config[key]);
  if (missing.length > 0) {
    throw new TomatoError('not_configured', `Missing configuration: ${missing.join(', ')}`);
  }
  const { status, text } = await request(buildDevlistRequest(config));
  if (status === 401 || status === 403) {
    throw new TomatoError('auth', `The router refused the login (HTTP ${status})`);
  }
  if (status < 200 || status >= 300) {
    throw new TomatoError('http', `The router answered HTTP ${status}`);
  }
  return toClients(parseDevlist(text), { trackWired: config.track_wired });
}
