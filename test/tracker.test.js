import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PresenceTracker } from '../src/tracker.js';

const PHONE = 'aa:aa:aa:aa:aa:01';
const LAPTOP = 'aa:aa:aa:aa:aa:02';
const GUEST = 'cc:cc:cc:cc:cc:01';
const MINUTE = 60_000;
const NONE = { connected: [], disconnected: [], newcomers: [] };

test('the first scan sets the states without any transition', () => {
  const tracker = new PresenceTracker();
  assert.deepEqual(tracker.update([PHONE], [PHONE, LAPTOP], 0, 3 * MINUTE), NONE);
  assert.equal(tracker.isPresent(PHONE), true);
  assert.equal(tracker.isPresent(LAPTOP), false);
  assert.equal(tracker.isPresent(GUEST), null);
});

test('a device is gone only once unseen for the away delay', () => {
  const tracker = new PresenceTracker();
  tracker.update([PHONE], [PHONE], 0, 3 * MINUTE);
  assert.deepEqual(tracker.update([], [PHONE], 1 * MINUTE, 3 * MINUTE), NONE);
  assert.equal(tracker.isPresent(PHONE), true, 'still home within the delay');
  assert.deepEqual(tracker.update([], [PHONE], 3 * MINUTE, 3 * MINUTE), {
    ...NONE,
    disconnected: [PHONE],
  });
  assert.equal(tracker.isPresent(PHONE), false);
  assert.deepEqual(tracker.update([], [PHONE], 4 * MINUTE, 3 * MINUTE), NONE, 'only once');
});

test('a device seen again within the delay never left', () => {
  const tracker = new PresenceTracker();
  tracker.update([PHONE], [PHONE], 0, 3 * MINUTE);
  tracker.update([], [PHONE], 2 * MINUTE, 3 * MINUTE);
  assert.deepEqual(tracker.update([PHONE], [PHONE], 2.5 * MINUTE, 3 * MINUTE), NONE);
  assert.deepEqual(tracker.update([], [PHONE], 5 * MINUTE, 3 * MINUTE), NONE);
  assert.equal(tracker.lastSeen(PHONE), 2.5 * MINUTE);
});

test('a device coming back is connected', () => {
  const tracker = new PresenceTracker();
  tracker.update([], [LAPTOP], 0, 0);
  assert.deepEqual(tracker.update([LAPTOP], [LAPTOP], MINUTE, 0), {
    ...NONE,
    connected: [LAPTOP],
  });
});

test('a device never seen since the start is a newcomer, after the first scan', () => {
  const tracker = new PresenceTracker();
  tracker.update([PHONE], [], 0, 0);
  assert.deepEqual(tracker.update([PHONE, GUEST], [], MINUTE, 0), {
    ...NONE,
    newcomers: [GUEST],
  });
  // Leaving and coming back is a connection, not a newcomer any more.
  tracker.update([PHONE], [], 2 * MINUTE, 0);
  assert.deepEqual(tracker.update([PHONE, GUEST], [], 3 * MINUTE, 0), {
    ...NONE,
    connected: [GUEST],
  });
});

test('with no away delay, a device is gone at the first scan missing it', () => {
  const tracker = new PresenceTracker();
  tracker.update([PHONE], [PHONE], 0, 0);
  assert.deepEqual(tracker.update([], [PHONE], 30_000, 0).disconnected, [PHONE]);
});
