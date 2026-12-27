import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafeHttpUrl,
  isSafeImageReference,
  validatePresetCategory,
  validateRpcProfileInput,
} from '../../src/lib/rpc/validation.ts';

test('validateRpcProfileInput accepts valid profile', () => {
  const result = validateRpcProfileInput({
    name: 'Test RPC',
    activityType: 'playing',
    applicationId: '123456789012345678',
    details: 'Dereceli',
    state: 'Lobide',
    largeImage: 'https://cdn.discordapp.com/icons/123/abc.png',
    largeImageText: 'Icon',
    smallImage: 'badge_1',
    smallImageText: 'Badge',
    buttons: [{ label: 'Site', url: 'https://example.com' }],
    timestamps: { mode: 'elapsed' },
    party: { enabled: true, size: 2, max: 5 },
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.name, 'Test RPC');
    assert.equal(result.data.buttons.length, 1);
    assert.equal(result.warnings.length, 0);
  }
});

test('validateRpcProfileInput rejects missing name and bad snowflake', () => {
  const missingName = validateRpcProfileInput({ name: '   ', activityType: 'playing' });
  assert.equal(missingName.ok, false);

  const badAppId = validateRpcProfileInput({
    name: 'Test',
    activityType: 'playing',
    applicationId: 'not-a-snowflake',
  });
  assert.equal(badAppId.ok, false);
});

test('validateRpcProfileInput rejects >2 buttons and private SSRF URLs', () => {
  const tooMany = validateRpcProfileInput({
    name: 'Test',
    buttons: [
      { label: '1', url: 'https://example.com/1' },
      { label: '2', url: 'https://example.com/2' },
      { label: '3', url: 'https://example.com/3' },
    ],
  });
  assert.equal(tooMany.ok, false);

  assert.equal(isSafeHttpUrl('http://localhost:3000'), false);
  assert.equal(isSafeHttpUrl('http://127.0.0.1/secret'), false);
  assert.equal(isSafeHttpUrl('http://192.168.1.1'), false);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('https://discord.com'), true);
});

test('validateRpcProfileInput emits honest warnings for custom activity and GIF', () => {
  const result = validateRpcProfileInput({
    name: 'Custom Card',
    activityType: 'custom',
    largeImage: 'https://example.com/banner.gif',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.ok(result.warnings.length >= 2);
  }
});

test('isSafeImageReference allows uploaded rpc paths, https URLs, and asset keys', () => {
  assert.equal(isSafeImageReference('/uploads/rpc/123e4567-e89b-12d3-a456-426614174000.png'), true);
  assert.equal(isSafeImageReference('/uploads/rpc/../../etc/passwd.png'), false);
  assert.equal(isSafeImageReference('my_asset-key_01'), true);
  assert.equal(isSafeImageReference('https://example.com/a.webp'), true);
  assert.equal(validatePresetCategory('Gaming'), 'Gaming');
  assert.equal(validatePresetCategory('Unknown'), 'Custom');
});
