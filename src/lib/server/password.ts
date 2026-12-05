import "server-only";

// Password hashing with PBKDF2 from the Web Crypto API, which Cloudflare
// Workers support natively. Each password gets its own random salt, and the
// hash is deliberately slow so a leaked database can't be cracked quickly.
// 100,000 rounds is the most Cloudflare Workers allow.
const ITERATIONS = 100_000;

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

// Returns e.g. "pbkdf2-sha256$100000$<salt>$<hash>". The settings are stored
// with the hash, so they can be raised later without breaking old passwords.
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, ITERATIONS);
  return `pbkdf2-sha256$${ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, expected] = stored.split("$");
  if (scheme !== "pbkdf2-sha256" || !iterations || !salt || !expected) return false;
  const actual = await pbkdf2(password, fromBase64(salt), Number(iterations));
  const wanted = fromBase64(expected);
  // Compare every byte, so the time taken doesn't hint at how much matched.
  if (actual.length !== wanted.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ wanted[i];
  return diff === 0;
}

// Run a hash anyway when there's no account, so "no such email" and "wrong
// password" take the same time and can't be told apart.
export async function wasteTime(password: string): Promise<void> {
  await pbkdf2(password, new Uint8Array(16), ITERATIONS);
}
