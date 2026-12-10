import { PlayerAggregateStats, RunRecord, SaveState } from '../types/game';

const STORAGE_KEY = 'atp_quest_save_v1';
const USERNAME_REGEX = /^[a-zA-Z0-9 _-]+$/;

export const DEFAULT_SAVE_STATE: SaveState = {
  username: '',
  unlockedStages: [0],
  completedStages: [],
  stageBestScores: {},
  highestScore: 0,
  highestAtp: 0,
  currentProgress: null,
  settings: {
    muted: false,
    volume: 0.8,
    difficulty: 'standard',
    touchControls: 'auto',
    reducedMotion: false,
  },
  quizResults: {},
  bestRuns: [],
  personalHistory: [],
};

export function validateUsername(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter a username with at least 2 characters.',
    };
  }
  if (cleaned.length > 24) {
    return {
      valid: false,
      cleaned,
      error: 'Username must be 24 characters or fewer.',
    };
  }
  if (!USERNAME_REGEX.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Use only letters, numbers, spaces, hyphens, or underscores.',
    };
  }
  return { valid: true, cleaned };
}

export function sanitizeDisplayNameToUsername(displayName: string | null | undefined): string {
  if (!displayName) return '';
  const stripped = displayName
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 24)
    .trim();
  return stripped.length >= 2 ? stripped : '';
}

export function computePlayerStats(runs: RunRecord[]): PlayerAggregateStats {
  if (runs.length === 0) {
    return {
      gamesPlayed: 0,
      highestScore: 0,
      bestTimeSeconds: null,
      avgScore: 0,
      avgTimeSeconds: 0,
    };
  }

  let totalScore = 0;
  let totalTime = 0;
  let highestScore = 0;
  const completedTimes: number[] = [];
  let minAnyTime = Infinity;

  for (const r of runs) {
    const score = Math.max(0, Math.round(r.score));
    const time = Math.max(0, Math.round(r.timeSeconds));
    totalScore += score;
    totalTime += time;
    if (score > highestScore) highestScore = score;
    if (time < minAnyTime) minAnyTime = time;
    if (r.outcome === 'completed') {
      completedTimes.push(time);
    }
  }

  const bestTimeSeconds =
    completedTimes.length > 0
      ? Math.min(...completedTimes)
      : Number.isFinite(minAnyTime)
      ? minAnyTime
      : null;

  return {
    gamesPlayed: runs.length,
    highestScore,
    bestTimeSeconds,
    avgScore: Math.round((totalScore / runs.length) * 10) / 10,
    avgTimeSeconds: Math.round((totalTime / runs.length) * 10) / 10,
  };
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return '—';
  }
  const rounded = Math.max(0, Math.round(seconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

export function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE_STATE;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const bestRuns = Array.isArray(parsed.bestRuns) ? parsed.bestRuns : [];
    const personalHistory = Array.isArray(parsed.personalHistory)
      ? parsed.personalHistory
      : bestRuns;

    return {
      ...DEFAULT_SAVE_STATE,
      ...parsed,
      username: typeof parsed.username === 'string' ? parsed.username : '',
      unlockedStages:
        Array.isArray(parsed.unlockedStages) && parsed.unlockedStages.length > 0
          ? parsed.unlockedStages
          : [0],
      completedStages: Array.isArray(parsed.completedStages) ? parsed.completedStages : [],
      stageBestScores: parsed.stageBestScores ?? {},
      settings: {
        ...DEFAULT_SAVE_STATE.settings,
        ...(parsed.settings ?? {}),
      },
      quizResults: parsed.quizResults ?? {},
      bestRuns,
      personalHistory,
    };
  } catch {
    return DEFAULT_SAVE_STATE;
  }
}

export function persistSaveState(state: SaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function clearSaveState(): SaveState {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return DEFAULT_SAVE_STATE;
}

export function mergeSaveStates(
  local: SaveState,
  cloud: Partial<SaveState> & { updatedAtIso?: string }
): SaveState {
  const unlockedStages = Array.from(
    new Set([...local.unlockedStages, ...(cloud.unlockedStages ?? [0])])
  ).sort((a, b) => a - b);

  const completedStages = Array.from(
    new Set([...local.completedStages, ...(cloud.completedStages ?? [])])
  ).sort((a, b) => a - b);

  const stageBestScores = { ...local.stageBestScores };
  if (cloud.stageBestScores) {
    for (const [key, val] of Object.entries(cloud.stageBestScores)) {
      const idx = Number(key) as keyof typeof stageBestScores;
      if (typeof val === 'number') {
        stageBestScores[idx] = Math.max(stageBestScores[idx] ?? 0, val);
      }
    }
  }

  const quizResults = {
    ...(cloud.quizResults ?? {}),
    ...local.quizResults,
  };

  const localEmpty =
    !local.username.trim() &&
    local.highestScore === 0 &&
    local.personalHistory.length === 0 &&
    local.currentProgress === null;

  const username = local.username.trim()
    ? local.username
    : cloud.username?.trim() || local.username;

  let currentProgress = local.currentProgress;
  if (!currentProgress && cloud.currentProgress) {
    currentProgress = cloud.currentProgress;
  } else if (currentProgress && cloud.currentProgress) {
    const localTime = Date.parse(currentProgress.updatedAtIso || '') || 0;
    const cloudTime = Date.parse(cloud.currentProgress.updatedAtIso || '') || 0;
    if (cloudTime > localTime) {
      currentProgress = cloud.currentProgress;
    }
  }

  return {
    ...local,
    username,
    unlockedStages,
    completedStages,
    stageBestScores,
    highestScore: Math.max(local.highestScore, cloud.highestScore ?? 0),
    highestAtp: Math.max(local.highestAtp, cloud.highestAtp ?? 0),
    currentProgress,
    settings: localEmpty && cloud.settings ? cloud.settings : local.settings,
    quizResults,
  };
}

