import { FirebaseError, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  DifficultyId,
  LeaderboardPlayerRow,
  QuizResultEntry,
  RunRecord,
  SaveState,
  SavedProgress,
  StageIndex,
  TouchControlMode,
} from './types/game';
import { DEFAULT_SAVE_STATE, validateUsername } from './utils/storage';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
export const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

export class AuthActionError extends Error {
  code: string;
  hostname?: string;

  constructor(message: string, code: string, hostname?: string) {
    super(message);
    this.name = 'AuthActionError';
    this.code = code;
    this.hostname = hostname;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

function mapFirebaseAuthError(error: unknown): never {
  if (error instanceof FirebaseError) {
    if (error.code === 'auth/unauthorized-domain') {
      const host =
        typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      throw new AuthActionError(
        `Google Sign-In is not yet enabled for "${host}". Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`,
        error.code,
        host
      );
    }
    if (error.code === 'auth/operation-not-allowed') {
      throw new AuthActionError(
        'Email/Password sign-in is not turned on yet. Enable Email/Password under Firebase Console → Authentication → Sign-in method.',
        error.code
      );
    }
    if (error.code === 'auth/email-already-in-use') {
      throw new AuthActionError(
        'An account with this email already exists. Try Log In instead.',
        error.code
      );
    }
    if (error.code === 'auth/invalid-email') {
      throw new AuthActionError(
        'Please enter a valid email address (e.g. friend@gmail.com).',
        error.code
      );
    }
    if (error.code === 'auth/weak-password') {
      throw new AuthActionError(
        'Password must be at least 6 characters long.',
        error.code
      );
    }
    if (
      error.code === 'auth/invalid-credential' ||
      error.code === 'auth/wrong-password' ||
      error.code === 'auth/user-not-found'
    ) {
      throw new AuthActionError(
        'Incorrect email or password. Please check and try again.',
        error.code
      );
    }
    if (error.code === 'auth/too-many-requests') {
      throw new AuthActionError(
        'Too many attempts. Please wait a moment and try again.',
        error.code
      );
    }
    if (error.code === 'auth/popup-closed-by-user') {
      throw new AuthActionError(
        'Sign-in popup was closed before completing.',
        error.code
      );
    }
    if (error.code === 'auth/popup-blocked') {
      throw new AuthActionError(
        'Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.',
        error.code
      );
    }
  }
  throw error;
}

export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    mapFirebaseAuthError(error);
  }
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
  username?: string
): Promise<User> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (username && username.trim()) {
      await updateProfile(cred.user, { displayName: username.trim() });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Non-fatal if rate-limited; user can click Resend in UI
    }
    return cred.user;
  } catch (error) {
    mapFirebaseAuthError(error);
  }
}

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return cred.user;
  } catch (error) {
    mapFirebaseAuthError(error);
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await sendEmailVerification(user);
  } catch (error) {
    mapFirebaseAuthError(error);
  }
}

export async function refreshAuthUser(): Promise<User | null> {
  const user = auth.currentUser;
  if (!user) return null;
  await user.reload();
  return auth.currentUser;
}

export async function sendResetPassword(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error) {
    mapFirebaseAuthError(error);
  }
}

export async function signOutFromFirebase(): Promise<void> {
  await signOut(auth);
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function normalizeUsernameForCloud(raw: string): string {
  const checked = validateUsername(raw);
  if (checked.valid) return checked.cleaned;
  return 'Biology Explorer';
}

function sanitizeStageList(raw: unknown, ensureStageZero: boolean): StageIndex[] {
  const validSet = new Set<StageIndex>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (
        typeof item === 'number' &&
        Number.isInteger(item) &&
        item >= 0 &&
        item <= 4
      ) {
        validSet.add(item as StageIndex);
      }
    }
  }
  if (ensureStageZero) validSet.add(0);
  return Array.from(validSet).sort((a, b) => a - b);
}

export interface CloudPlayerProfileData extends Partial<SaveState> {
  updatedAtIso?: string;
}

const STAGE_KEYS = ['s0', 's1', 's2', 's3', 's4'] as const;

export async function fetchPlayerProfile(
  uid: string
): Promise<CloudPlayerProfileData | null> {
  if (!uid) return null;
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data();

    const rawSettings = (data.settings ?? {}) as Record<string, unknown>;
    const diff = rawSettings.difficulty;
    const difficulty: DifficultyId =
      diff === 'guided' || diff === 'sprint' || diff === 'standard'
        ? diff
        : DEFAULT_SAVE_STATE.settings.difficulty;
    const touch = rawSettings.touchControls;
    const touchControls: TouchControlMode =
      touch === 'on' || touch === 'off' || touch === 'auto'
        ? touch
        : DEFAULT_SAVE_STATE.settings.touchControls;

    const rawScores = (data.stageBestScores ?? {}) as Record<string, unknown>;
    const stageBestScores: Partial<Record<StageIndex, number>> = {};
    STAGE_KEYS.forEach((k, idx) => {
      const val = Number(rawScores[k] ?? 0);
      if (val > 0) {
        stageBestScores[idx as StageIndex] = Math.round(val);
      }
    });

    const rawQuizzes = (data.quizResults ?? {}) as Record<string, Record<string, unknown>>;
    const quizResults: Partial<Record<StageIndex, QuizResultEntry>> = {};
    STAGE_KEYS.forEach((k, idx) => {
      const q = rawQuizzes[k];
      if (q && q.answered === true) {
        quizResults[idx as StageIndex] = {
          answered: true,
          correct: Boolean(q.correct),
          selectedIndex: Math.max(0, Math.min(3, Math.round(Number(q.selectedIndex ?? 0)))),
        };
      }
    });

    let currentProgress: SavedProgress | null = null;
    if (data.hasProgress === true && data.currentProgress) {
      const p = data.currentProgress as Record<string, unknown>;
      const pDiff = p.difficulty;
      currentProgress = {
        stageIndex: Math.max(0, Math.min(4, Math.round(Number(p.stageIndex ?? 0)))) as StageIndex,
        difficulty:
          pDiff === 'guided' || pDiff === 'sprint' || pDiff === 'standard'
            ? pDiff
            : 'standard',
        atpCount: Math.max(0, Math.min(38, Math.round(Number(p.atpCount ?? 0)))),
        score: Math.max(0, Math.round(Number(p.score ?? 0))),
        o2Delivered: Math.max(0, Math.round(Number(p.o2Delivered ?? 0))),
        co2Cleared: Math.max(0, Math.round(Number(p.co2Cleared ?? 0))),
        h2oMade: Math.max(0, Math.round(Number(p.h2oMade ?? 0))),
        elapsedSeconds: Math.max(0, Math.round(Number(p.elapsedSeconds ?? 0))),
        updatedAtIso:
          typeof p.updatedAtIso === 'string' && p.updatedAtIso
            ? p.updatedAtIso
            : new Date().toISOString(),
      };
    }

    return {
      username: typeof data.username === 'string' ? data.username : '',
      unlockedStages: sanitizeStageList(data.unlockedStages, true),
      completedStages: sanitizeStageList(data.completedStages, false),
      highestScore: Math.max(0, Math.round(Number(data.highestScore ?? 0))),
      highestAtp: Math.max(0, Math.min(38, Math.round(Number(data.highestAtp ?? 0)))),
      stageBestScores,
      quizResults,
      currentProgress,
      settings: {
        muted: Boolean(rawSettings.muted),
        volume:
          typeof rawSettings.volume === 'number'
            ? Math.max(0, Math.min(1, rawSettings.volume))
            : DEFAULT_SAVE_STATE.settings.volume,
        difficulty,
        touchControls,
        reducedMotion: Boolean(rawSettings.reducedMotion),
      },
      updatedAtIso: timestampToIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlayerProfile(
  uid: string,
  state: SaveState
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid || !currentUser.emailVerified) {
    return;
  }

  const safeName = normalizeUsernameForCloud(state.username);
  const unlockedStages = sanitizeStageList(state.unlockedStages, true);
  const completedStages = sanitizeStageList(state.completedStages, false);
  const highestScore = Math.max(0, Math.min(1000000, Math.round(state.highestScore)));
  const highestAtp = Math.max(0, Math.min(38, Math.round(state.highestAtp)));

  const stageBestScores = {
    s0: Math.max(0, Math.min(1000000, Math.round(state.stageBestScores[0] ?? 0))),
    s1: Math.max(0, Math.min(1000000, Math.round(state.stageBestScores[1] ?? 0))),
    s2: Math.max(0, Math.min(1000000, Math.round(state.stageBestScores[2] ?? 0))),
    s3: Math.max(0, Math.min(1000000, Math.round(state.stageBestScores[3] ?? 0))),
    s4: Math.max(0, Math.min(1000000, Math.round(state.stageBestScores[4] ?? 0))),
  };

  const toQuizMap = (idx: StageIndex) => {
    const q = state.quizResults[idx];
    if (!q?.answered) {
      return { answered: false, correct: false, selectedIndex: -1 };
    }
    return {
      answered: true,
      correct: Boolean(q.correct),
      selectedIndex: Math.max(0, Math.min(3, Math.round(q.selectedIndex))),
    };
  };

  const quizResults = {
    s0: toQuizMap(0),
    s1: toQuizMap(1),
    s2: toQuizMap(2),
    s3: toQuizMap(3),
    s4: toQuizMap(4),
  };

  const hasProgress = state.currentProgress !== null;
  const p = state.currentProgress;
  const currentProgress = p
    ? {
        stageIndex: Math.max(0, Math.min(4, Math.round(p.stageIndex))),
        difficulty:
          p.difficulty === 'guided' || p.difficulty === 'sprint'
            ? p.difficulty
            : 'standard',
        atpCount: Math.max(0, Math.min(38, Math.round(p.atpCount))),
        score: Math.max(0, Math.min(1000000, Math.round(p.score))),
        o2Delivered: Math.max(0, Math.min(10000, Math.round(p.o2Delivered))),
        co2Cleared: Math.max(0, Math.min(10000, Math.round(p.co2Cleared))),
        h2oMade: Math.max(0, Math.min(10000, Math.round(p.h2oMade))),
        elapsedSeconds: Math.max(0, Math.min(1000000, Math.round(p.elapsedSeconds))),
        updatedAtIso: String(p.updatedAtIso || new Date().toISOString()).slice(0, 40),
      }
    : {
        stageIndex: 0,
        difficulty: 'standard',
        atpCount: 0,
        score: 0,
        o2Delivered: 0,
        co2Cleared: 0,
        h2oMade: 0,
        elapsedSeconds: 0,
        updatedAtIso: '',
      };

  const settings = {
    muted: Boolean(state.settings.muted),
    volume: Math.max(0, Math.min(1, Number(state.settings.volume ?? 0.8))),
    difficulty:
      state.settings.difficulty === 'guided' || state.settings.difficulty === 'sprint'
        ? state.settings.difficulty
        : 'standard',
    touchControls:
      state.settings.touchControls === 'on' || state.settings.touchControls === 'off'
        ? state.settings.touchControls
        : 'auto',
    reducedMotion: Boolean(state.settings.reducedMotion),
  };

  const path = `players/${uid}`;
  try {
    await setDoc(doc(db, 'players', uid), {
      ownerUid: uid,
      username: safeName,
      unlockedStages,
      completedStages,
      highestScore,
      highestAtp,
      stageBestScores,
      quizResults,
      hasProgress,
      currentProgress,
      settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboardPlayers(): Promise<LeaderboardPlayerRow[]> {
  const path = 'leaderboardPlayers';
  try {
    const q = query(
      collection(db, path),
      where('avgScore', '>=', 0),
      orderBy('avgScore', 'desc'),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      return {
        playerId: d.id,
        ownerUid: String(data.ownerUid ?? d.id),
        username: String(data.username ?? 'Explorer'),
        gamesPlayed: Number(data.gamesPlayed ?? 1),
        totalScore: Number(data.totalScore ?? 0),
        totalTimeSeconds: Number(data.totalTimeSeconds ?? 0),
        avgScore: Number(data.avgScore ?? 0),
        avgTimeSeconds: Number(data.avgTimeSeconds ?? 0),
        highestScore: Number(data.highestScore ?? 0),
        bestTimeSeconds: Number(data.bestTimeSeconds ?? 0),
        bestAtp: Number(data.bestAtp ?? 0),
        updatedAtIso: timestampToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPersonalGames(uid: string): Promise<RunRecord[]> {
  if (!uid) return [];
  const path = `players/${uid}/personalGames`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      const diff = data.difficulty;
      const difficulty: DifficultyId =
        diff === 'guided' || diff === 'standard' || diff === 'sprint' ? diff : 'standard';
      const outcome = data.outcome === 'completed' ? 'completed' : 'depleted';
      return {
        id: d.id,
        username: typeof data.username === 'string' ? data.username : undefined,
        dateIso: timestampToIso(data.createdAt),
        difficulty,
        atpTotal: Math.max(0, Math.min(38, Math.round(Number(data.atpTotal ?? 0)))),
        score: Math.max(0, Math.round(Number(data.score ?? 0))),
        o2Delivered: Math.max(0, Math.round(Number(data.o2Delivered ?? 0))),
        timeSeconds: Math.max(0, Math.round(Number(data.timeSeconds ?? 0))),
        outcome,
        syncedToCloud: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordRunToFirestore(
  uid: string,
  username: string,
  run: RunRecord
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid || !currentUser.emailVerified) {
    return;
  }

  const safeName = normalizeUsernameForCloud(username);
  const safeScore = Math.max(0, Math.min(1000000, Math.round(run.score)));
  const safeTime = Math.max(0, Math.min(1000000, Math.round(run.timeSeconds)));
  const safeAtp = Math.max(0, Math.min(38, Math.round(run.atpTotal)));
  const safeO2 = Math.max(0, Math.min(10000, Math.round(run.o2Delivered)));
  const safeDifficulty: DifficultyId =
    run.difficulty === 'guided' || run.difficulty === 'sprint' ? run.difficulty : 'standard';
  const safeOutcome = run.outcome === 'completed' ? 'completed' : 'depleted';

  const personalPath = `players/${uid}/personalGames`;
  try {
    await addDoc(collection(db, personalPath), {
      ownerUid: uid,
      username: safeName,
      score: safeScore,
      timeSeconds: safeTime,
      atpTotal: safeAtp,
      o2Delivered: safeO2,
      difficulty: safeDifficulty,
      outcome: safeOutcome,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, personalPath);
  }

  const leaderboardPath = `leaderboardPlayers/${uid}`;
  const playerRef = doc(db, 'leaderboardPlayers', uid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists()) {
        tx.set(playerRef, {
          ownerUid: uid,
          username: safeName,
          gamesPlayed: 1,
          totalScore: safeScore,
          totalTimeSeconds: safeTime,
          avgScore: safeScore,
          avgTimeSeconds: safeTime,
          highestScore: safeScore,
          bestTimeSeconds: safeTime,
          bestAtp: safeAtp,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const prev = snap.data();
      const prevGames = Math.max(0, Math.round(Number(prev.gamesPlayed ?? 0)));
      const prevTotalScore = Math.max(0, Math.round(Number(prev.totalScore ?? 0)));
      const prevTotalTime = Math.max(0, Math.round(Number(prev.totalTimeSeconds ?? 0)));
      const prevHigh = Math.max(0, Math.round(Number(prev.highestScore ?? 0)));
      const prevBestTime = Math.max(0, Math.round(Number(prev.bestTimeSeconds ?? safeTime)));
      const prevBestAtp = Math.max(0, Math.round(Number(prev.bestAtp ?? 0)));

      const gamesPlayed = Math.min(100000, prevGames + 1);
      const totalScore = Math.min(100000000, prevTotalScore + safeScore);
      const totalTimeSeconds = Math.min(100000000, prevTotalTime + safeTime);
      const avgScore = Math.min(1000000, Math.round((totalScore / gamesPlayed) * 10) / 10);
      const avgTimeSeconds = Math.min(
        1000000,
        Math.round((totalTimeSeconds / gamesPlayed) * 10) / 10
      );
      const highestScore = Math.max(prevHigh, safeScore);
      const bestAtp = Math.max(prevBestAtp, safeAtp);

      const bestTimeSeconds =
        prevBestAtp < 38 && safeOutcome === 'completed'
          ? safeTime
          : safeOutcome === 'completed'
          ? Math.min(prevBestTime, safeTime)
          : prevBestAtp >= 38
          ? prevBestTime
          : Math.min(prevBestTime, safeTime);

      tx.update(playerRef, {
        username: safeName,
        gamesPlayed,
        totalScore,
        totalTimeSeconds,
        avgScore,
        avgTimeSeconds,
        highestScore,
        bestTimeSeconds,
        bestAtp,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, leaderboardPath);
  }
}

export async function updateLeaderboardUsername(
  uid: string,
  username: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid || !currentUser.emailVerified) {
    return;
  }
  const safeName = normalizeUsernameForCloud(username);
  const path = `leaderboardPlayers/${uid}`;
  const ref = doc(db, 'leaderboardPlayers', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    if (snap.data()?.username === safeName) return;
    await updateDoc(ref, {
      username: safeName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncLocalRunsToCloud(
  uid: string,
  username: string,
  unsyncedRuns: RunRecord[]
): Promise<string[]> {
  const syncedIds: string[] = [];
  const batch = unsyncedRuns.slice(0, 25).reverse();
  for (const run of batch) {
    await recordRunToFirestore(uid, run.username || username, run);
    syncedIds.push(run.id);
  }
  return syncedIds;
}
