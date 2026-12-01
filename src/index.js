/**
 * Public entry point for base64url-nopad-kit.
 *
 * We re-export from core.js so consumers can import from the package root
 * without knowing the internal file layout. Only the two functions below
 * are part of the public API.
 */
export { encode, decode } from './core.js';
