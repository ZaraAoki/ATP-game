# Firestore Security Specification — ATP QUEST

## 1. Data Invariants
1. **Public Leaderboard Non-PII**: `/leaderboardPlayers/{playerId}` contains only game metrics (`username`, `gamesPlayed`, `avgScore`, `avgTimeSeconds`, `highestScore`, `bestTimeSeconds`, `bestAtp`) and `ownerUid`. No email, phone, or PII is stored there.
2. **Ownership & Identity Integrity**: A player can only create or update `/leaderboardPlayers/{playerId}` when `playerId == request.auth.uid`, `request.resource.data.ownerUid == request.auth.uid`, and `request.auth.token.email_verified == true`.
3. **Personal Games Isolation**: `/players/{userId}/personalGames/{gameId}` is strictly private to `userId == request.auth.uid`. Other players cannot read or write another player's personal game runs.
4. **Immutable Ownership & Temporal Integrity**: `ownerUid` cannot change after creation, `createdAt` / `updatedAt` must equal `request.time`, and all numeric bounds (`atpTotal <= 38`, `score >= 0`, `gamesPlayed >= 1`) are enforced.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated Create Leaderboard**: `auth = null` attempting `create /leaderboardPlayers/fakeId` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: `auth.uid = "userA"` creating `/leaderboardPlayers/userB` with `ownerUid: "userB"` -> `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection**: `auth.uid = "userA"` creating `/leaderboardPlayers/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
4. **Oversized Username Poisoning**: `username` of 100 characters -> `PERMISSION_DENIED`.
5. **Invalid Username Characters**: `username: "<script>alert(1)</script>"` -> `PERMISSION_DENIED`.
6. **Negative / Fake ATP Yield**: `bestAtp: 999` or `score: -50` -> `PERMISSION_DENIED`.
7. **Forged Timestamp**: `updatedAt` set to a client-chosen past date instead of `request.time` -> `PERMISSION_DENIED`.
8. **Cross-User Personal Games Read**: `auth.uid = "userA"` reading `/players/userB/personalGames/run1` -> `PERMISSION_DENIED`.
9. **Cross-User Personal Games Write**: `auth.uid = "userA"` creating `/players/userB/personalGames/run1` -> `PERMISSION_DENIED`.
10. **OwnerUID Mutation on Update**: `auth.uid = "userA"` updating `/leaderboardPlayers/userA` attempting to change `ownerUid` -> `PERMISSION_DENIED`.
11. **Path ID Poisoning**: Document ID > 128 chars or containing invalid symbols -> `PERMISSION_DENIED`.
12. **Unverified Email Write**: `auth.token.email_verified = false` attempting write -> `PERMISSION_DENIED`.
