/**
 * Reference security rule assertions covering the 12 adversarial payloads in security_spec.md.
 * Run with @firebase/rules-unit-testing against a local Firestore emulator when testing offline.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated create leaderboard', expected: 'PERMISSION_DENIED' },
  { name: 'Identity spoofing on leaderboard create', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection (isAdmin)', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized username (>24 chars)', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid username characters', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid ATP (>38) or negative score', expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged timestamp', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user personalGames read', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user personalGames create', expected: 'PERMISSION_DENIED' },
  { name: 'OwnerUID mutation on update', expected: 'PERMISSION_DENIED' },
  { name: 'Path ID poisoning (>128 chars)', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email write', expected: 'PERMISSION_DENIED' },
] as const;
