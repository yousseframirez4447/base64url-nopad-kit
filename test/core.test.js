import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from '../src/index.js';

// Helper: compare two Uint8Arrays byte by byte. assert.deepEqual on typed
// arrays is fine in modern Node, but an explicit helper makes failures clearer.
function assertBytesEqual(actual, expected) {
  assert.ok(actual instanceof Uint8Array, 'expected a Uint8Array');
  assert.equal(actual.length, expected.length, 'length mismatch');
  for (let i = 0; i < expected.length; i++) {
    assert.equal(actual[i], expected[i], `byte ${i} differs`);
  }
}

// RFC 4648 test vectors, converted to the no-padding base64url form.
// These are the canonical examples and cover all three remainder cases.
const RFC_VECTORS = [
  { bytes: [], encoded: '' },
  { bytes: [0x66], encoded: 'Zg' },
  { bytes: [0x66, 0x6f], encoded: 'Zm8' },
  { bytes: [0x66, 0x6f, 0x6f], encoded: 'Zm9v' },
  { bytes: [0x66, 0x6f, 0x6f, 0x62], encoded: 'Zm9vYg' },
  { bytes: [0x66, 0x6f, 0x6f, 0x62, 0x61], encoded: 'Zm9vYmE' },
  { bytes: [0x66, 0x6f, 0x6f, 0x62, 0x61, 0x72], encoded: 'Zm9vYmFy' },
];

test('encodes RFC 4648 vectors without padding', () => {
  for (const { bytes, encoded } of RFC_VECTORS) {
    assert.equal(encode(new Uint8Array(bytes)), encoded);
  }
});

test('decodes RFC 4648 vectors without padding', () => {
  for (const { bytes, encoded } of RFC_VECTORS) {
    assertBytesEqual(decode(encoded), new Uint8Array(bytes));
  }
});

test('uses the URL-safe alphabet for bytes that differ from standard base64', () => {
  // 0xfb 0xff encodes to '+/' in standard base64 and '-_' in base64url.
  // This is the whole point of the library, so we assert it directly.
  const bytes = new Uint8Array([0xfb, 0xff]);
  assert.equal(encode(bytes), '-_8');
  assertBytesEqual(decode('-_8'), bytes);
});

test('round-trips every single byte value', () => {
  for (let b = 0; b < 256; b++) {
    const input = new Uint8Array([b]);
    assertBytesEqual(decode(encode(input)), input);
  }
});

test('round-trips a range of lengths to exercise all remainders', () => {
  for (let n = 0; n < 32; n++) {
    const input = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      input[i] = (i * 37 + 11) & 0xff;
    }
    assertBytesEqual(decode(encode(input)), input);
  }
});

test('decode accepts padded input for interoperability', () => {
  // Some producers still emit '=' padding; we accept it on decode even
  // though our encoder never produces it.
  assertBytesEqual(decode('Zg=='), new Uint8Array([0x66]));
  assertBytesEqual(decode('Zm8='), new Uint8Array([0x66, 0x6f]));
  assertBytesEqual(decode('Zm9v'), new Uint8Array([0x66, 0x6f, 0x6f]));
});

test('decode of empty string yields empty bytes', () => {
  assertBytesEqual(decode(''), new Uint8Array(0));
});

test('encode of empty input yields empty string', () => {
  assert.equal(encode(new Uint8Array(0)), '');
});

test('decode rejects a length that cannot encode a whole byte', () => {
  // One leftover character carries only 6 bits, not a full byte.
  assert.throws(() => decode('A'), /invalid base64url length/);
});

test('decode rejects characters outside the base64url alphabet', () => {
  assert.throws(() => decode('Zm9v!'), /invalid base64url character/);
  // Standard base64 characters '+' and '/' are not in the base64url alphabet.
  assert.throws(() => decode('+/8='), /invalid base64url character/);
});

test('encode rejects non-Uint8Array input', () => {
  assert.throws(() => encode('not bytes'), TypeError);
  assert.throws(() => encode([1, 2, 3]), TypeError);
});

test('decode rejects non-string input', () => {
  assert.throws(() => decode(123), TypeError);
  assert.throws(() => decode(new Uint8Array([1, 2, 3])), TypeError);
});

test('encode accepts a Node Buffer because it is a Uint8Array', () => {
  const buf = Buffer.from('foo');
  assert.equal(encode(buf), 'Zm9v');
});
