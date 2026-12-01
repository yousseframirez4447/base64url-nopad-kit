const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// Reverse lookup table for decoding. Built once at module load.
const BASE64URL_LOOKUP = (() => {
  const table = new Int16Array(256).fill(-1);
  for (let i = 0; i < BASE64URL_ALPHABET.length; i++) {
    table[BASE64URL_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

/**
 * Encode a Uint8Array (or Buffer) into a base64url string without padding.
 *
 * We accept any Uint8Array so the function works with Node Buffers, Web
 * Crypto output, and plain byte arrays alike. The output uses '-' and '_'
 * instead of '+' and '/', and omits '=' padding, as required by RFC 4648
 * section 5 and by JWT (RFC 7515).
 *
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function encode(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError('encode expects a Uint8Array');
  }

  let out = '';
  const len = bytes.length;
  let i = 0;

  // Process complete 3-byte groups. Each group maps to 4 characters.
  for (; i + 3 <= len; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out +=
      BASE64URL_ALPHABET[(n >> 18) & 63] +
      BASE64URL_ALPHABET[(n >> 12) & 63] +
      BASE64URL_ALPHABET[(n >> 6) & 63] +
      BASE64URL_ALPHABET[n & 63];
  }

  // Handle the remaining 1 or 2 bytes. We deliberately do not emit '='
  // padding; base64url without padding is the JWT convention.
  const remaining = len - i;
  if (remaining === 1) {
    const n = bytes[i] << 16;
    out +=
      BASE64URL_ALPHABET[(n >> 18) & 63] +
      BASE64URL_ALPHABET[(n >> 12) & 63];
  } else if (remaining === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out +=
      BASE64URL_ALPHABET[(n >> 18) & 63] +
      BASE64URL_ALPHABET[(n >> 12) & 63] +
      BASE64URL_ALPHABET[(n >> 6) & 63];
  }

  return out;
}

/**
 * Decode a base64url string (with or without padding) into a Uint8Array.
 *
 * We accept padding because some producers still emit it; rejecting it would
 * make the decoder less useful than the encoder. We reject any character
 * outside the base64url alphabet plus '=', and we reject impossible lengths
 * (a single leftover character cannot encode a byte).
 *
 * @param {string} text
 * @returns {Uint8Array}
 */
export function decode(text) {
  if (typeof text !== 'string') {
    throw new TypeError('decode expects a string');
  }

  // Strip padding. We allow it on input for interoperability, but the
  // canonical form this library produces never contains it.
  let s = text;
  while (s.endsWith('=')) {
    s = s.slice(0, -1);
  }

  const len = s.length;
  if (len === 0) {
    return new Uint8Array(0);
  }

  // Reject invalid characters before checking length, so a string that
  // contains an out-of-alphabet character reports that problem rather
  // than a length problem.
  for (let i = 0; i < len; i++) {
    const code = s.charCodeAt(i);
    const value = code < 256 ? BASE64URL_LOOKUP[code] : -1;
    if (value < 0) {
      throw new Error(`invalid base64url character at index ${i}`);
    }
  }

  // A base64 group of 4 characters encodes 3 bytes. A remainder of 1
  // character is never valid: 6 bits cannot represent a whole byte.
  if (len % 4 === 1) {
    throw new Error('invalid base64url length');
  }

  const outLen = Math.floor((len * 6) / 8);
  const out = new Uint8Array(outLen);
  let outIndex = 0;
  let buffer = 0;
  let bits = 0;

  for (let i = 0; i < len; i++) {
    const code = s.charCodeAt(i);
    const value = code < 256 ? BASE64URL_LOOKUP[code] : -1;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[outIndex++] = (buffer >> bits) & 0xff;
    }
  }

  return out;
}
