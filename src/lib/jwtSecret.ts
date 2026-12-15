import 'server-only';

let cachedSecretStr: string | null = null;
let cachedKeyBytes: Uint8Array | null = null;

/**
 * Returns the HMAC key used to sign and verify session and auxiliary JWT cookies.
 * Requires a dedicated server-only secret (`SESSION_SECRET` or `AUTH_SECRET`) of at least 32 characters.
 */
export function getJwtSecretKey(): Uint8Array {
  const raw = (process.env.SESSION_SECRET || process.env.AUTH_SECRET || '').trim();
  if (raw.length < 32) {
    throw new Error(
      'SESSION_SECRET environment variable must be set to a random secret of at least 32 characters.'
    );
  }

  if (cachedSecretStr !== raw || !cachedKeyBytes) {
    cachedSecretStr = raw;
    cachedKeyBytes = new TextEncoder().encode(raw);
  }

  return cachedKeyBytes;
}
