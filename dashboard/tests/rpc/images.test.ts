import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectImageSignature,
  generateRpcImageFilename,
  isSafeRpcFilename,
} from '../../src/lib/rpc/images.ts';

test('detectImageSignature recognizes PNG, JPEG, WebP, and GIF', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(detectImageSignature(png)?.mimeType, 'image/png');

  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(detectImageSignature(jpg)?.mimeType, 'image/jpeg');

  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(detectImageSignature(webp)?.mimeType, 'image/webp');

  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
  assert.equal(detectImageSignature(gif)?.isAnimatedFormat, true);
});

test('detectImageSignature rejects SVG and disguised text files', () => {
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.equal(detectImageSignature(svg), null);

  const tiny = new Uint8Array([1, 2, 3]);
  assert.equal(detectImageSignature(tiny), null);
});

test('generateRpcImageFilename and isSafeRpcFilename prevent traversal', () => {
  const name = generateRpcImageFilename('.png');
  assert.equal(isSafeRpcFilename(name), true);
  assert.equal(isSafeRpcFilename('../secret.png'), false);
  assert.equal(isSafeRpcFilename('shell.php.png'), false);
});
