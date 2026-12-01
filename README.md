# base64url-nopad-kit

Encodes and decodes bytes using the base64url alphabet without padding, the form used by JWT payloads and other URL-safe tokens.

```js
import { encode, decode } from 'base64url-nopad-kit';

const bytes = new Uint8Array([0x66, 0x6f, 0x6f]); // "foo"
const token = encode(bytes); // "Zm9v"
const back = decode(token); // Uint8Array [0x66, 0x6f, 0x6f]
```

## Why this exists

Standard base64 uses `+` and `/`, which are not safe to drop into a URL or a JWT segment without further escaping, and it pads with `=`. This library emits the base64url alphabet (`-` and `_`) and never emits padding, so the output can be placed directly into a URL segment or a JWT.

The trade-off: we accept padding on **decode** but never produce it on **encode**. Some producers still emit `=`, and rejecting it would make the decoder less useful than the encoder. The canonical form this library produces is unpadded.

## The awkward edge

A base64url string whose length is `1 mod 4` is invalid: a single leftover character carries six bits, which is not a whole byte. `decode` throws for that case. If you are decoding untrusted input, wrap the call in a try/catch.

## API

### `encode(bytes: Uint8Array): string`

Encodes a `Uint8Array` (or `Buffer`, which is a `Uint8Array`) into a base64url string without padding. Throws `TypeError` if given anything else.

### `decode(text: string): Uint8Array`

Decodes a base64url string into a `Uint8Array`. Accepts optional `=` padding. Throws `TypeError` for non-strings, and `Error` for invalid characters or an impossible length.
