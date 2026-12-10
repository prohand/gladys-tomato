// -----------------------------------------------------------------------------
// Presence state machine.
//
// Turns the successive snapshots of the router ("these MACs are connected
// now") into transitions: a device CONNECTED, a device DISCONNECTED (once
// unseen for `consider_home`), a device never seen before showed up.
//
// The first observation of a device only sets its state, without a
// transition: restarting the integration must not tell every scene that the
// whole household just came home.
// -----------------------------------------------------------------------------

export class PresenceTracker {
  constructor() {
    /** @type {Map<string, { present: boolean, lastSeen: number|null }>} */
    this.entries = new Map();
    this.scans = 0;
  }

  /**
   * Apply one snapshot of the router.
   *
   * @param {Iterable<string>} seenMacs MACs connected right now
   * @param {Iterable<string>} trackedMacs MACs whose state matters even when
   *   unseen (the devices created in Gladys)
   * @param {number} now timestamp, in ms
   * @param {number} considerHomeMs grace delay before a disconnection
   * @returns {{ connected: string[], disconnected: string[], newcomers: string[] }}
   */
  update(seenMacs, trackedMacs, now, considerHomeMs) {
    const seen = new Set(seenMacs);
    const firstScan = this.scans === 0;
    const connected = [];
    const disconnected = [];
    const newcomers = [];

    for (const mac of seen) {
      const entry = this.entries.get(mac);
      if (!entry) {
        this.entries.set(mac, { present: true, lastSeen: now });
        if (!firstScan) newcomers.push(mac);
      } else {
        if (!entry.present) connected.push(mac);
        entry.present = true;
        entry.lastSeen = now;
      }
    }

    for (const mac of trackedMacs) {
      if (!seen.has(mac) && !this.entries.has(mac)) {
        // Tracked but never seen since the start: away, without a transition.
        this.entries.set(mac, { present: false, lastSeen: null });
      }
    }

    for (const [mac, entry] of this.entries) {
      if (seen.has(mac) || !entry.present) continue;
      if (now - entry.lastSeen >= considerHomeMs) {
        entry.present = false;
        disconnected.push(mac);
      }
    }

    this.scans += 1;
    return { connected, disconnected, newcomers };
  }

  /** `true` / `false` once observed, `null` while unknown. */
  isPresent(mac) {
    return this.entries.get(mac)?.present ?? null;
  }

  /** Timestamp (ms) of the last snapshot listing the MAC, or `null`. */
  lastSeen(mac) {
    return this.entries.get(mac)?.lastSeen ?? null;
  }
}
