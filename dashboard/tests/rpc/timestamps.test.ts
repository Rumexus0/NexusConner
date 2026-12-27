import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCustomOffsetSeconds,
  formatDuration,
  resolveRpcTimestamps,
} from '../../src/lib/rpc/timestamps.ts';

test('formatDuration handles mm:ss and h:mm:ss', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(125), '02:05');
  assert.equal(formatDuration(3661), '1:01:01');
});

test('computeCustomOffsetSeconds clamps values safely', () => {
  assert.equal(
    computeCustomOffsetSeconds({ customHours: 1, customMinutes: 2, customSeconds: 3 }),
    3723
  );
  assert.equal(
    computeCustomOffsetSeconds({ customHours: -5, customMinutes: 99, customSeconds: 120 }),
    59 * 60 + 59
  );
});

test('resolveRpcTimestamps computes none, elapsed, custom_elapsed, and countdown', () => {
  const start = 1_700_000_000_000;
  const now = start + 90_000;

  const none = resolveRpcTimestamps(
    { mode: 'none', customHours: 0, customMinutes: 0, customSeconds: 0, countdownMinutes: 30 },
    now,
    start
  );
  assert.equal(none.displayText, null);

  const elapsed = resolveRpcTimestamps(
    { mode: 'elapsed', customHours: 0, customMinutes: 0, customSeconds: 0, countdownMinutes: 30 },
    now,
    start
  );
  assert.equal(elapsed.displayText, '01:30 geçti');

  const customElapsed = resolveRpcTimestamps(
    { mode: 'custom_elapsed', customHours: 2, customMinutes: 0, customSeconds: 0, countdownMinutes: 30 },
    now,
    start
  );
  assert.equal(customElapsed.displayText, '2:01:30 geçti');

  const countdown = resolveRpcTimestamps(
    { mode: 'countdown', customHours: 0, customMinutes: 0, customSeconds: 0, countdownMinutes: 5 },
    now,
    start
  );
  assert.equal(countdown.displayText, '03:30 kaldı');
  assert.equal(countdown.isCountdown, true);
});
