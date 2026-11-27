// Characters that can't be confused when read aloud or copied by hand (no 0/O, 1/l/I).
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

// A one-time password a Head Admin hands over in person: 16 random characters
// (about 92 bits) in groups of four, e.g. "k7Qm-4xTz-Rb9w-Hn2p".
export function generateTemporaryPassword(): string {
  const chars: string[] = [];
  // Rejection sampling keeps every character equally likely.
  const limit = 256 - (256 % ALPHABET.length);
  while (chars.length < 16) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte < limit && chars.length < 16) chars.push(ALPHABET[byte % ALPHABET.length]);
    }
  }
  return [0, 4, 8, 12].map((start) => chars.slice(start, start + 4).join("")).join("-");
}
