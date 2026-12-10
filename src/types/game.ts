export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_SUMMARY'
  | 'GAME_OVER'
  | 'VICTORY';

export type DifficultyId = 'guided' | 'standard' | 'sprint';

export type StageIndex = 0 | 1 | 2 | 3 | 4;

export type PlayerRole = 'oxygen' | 'glucose';

export interface StageQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StageObjective {
  id: string;
  label: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface StageMeta {
  index: StageIndex;
  id: string;
  name: string;
  location: string;
  playerRole: PlayerRole;
  controllingLabel: string;
  cellConnectionNote: string;
  equationStep: string;
  miniGameHint: string;
  scienceSummary: string;
  imagePath: string;
  quiz: StageQuizQuestion;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  summary: string;
  hazardSpeedMult: number;
  damageMult: number;
  scoreMult: number;
}

export interface StageSummaryData {
  stageIndex: StageIndex;
  stageName: string;
  atpEarnedThisStage: number;
  totalAtp: number;
  o2Delivered: number;
  co2Cleared: number;
  h2oMade: number;
  stageScore: number;
  totalScore: number;
  integrity: number;
  timeSeconds: number;
}

export interface HudSnapshot {
  stageIndex: StageIndex;
  playerRole: PlayerRole;
  atpCount: number;
  score: number;
  o2Delivered: number;
  co2Cleared: number;
  h2oMade: number;
  integrity: number;
  diaphragmPull: number;
  heartbeatCharge: number;
  actionCooldownRatio: number;
  actionButtonLabel: string;
  combo: number;
  statusNote: string;
  objectives: StageObjective[];
  elapsedSeconds: number;
}

export interface RunRecord {
  id: string;
  username?: string;
  dateIso: string;
  difficulty: DifficultyId;
  atpTotal: number;
  score: number;
  o2Delivered: number;
  timeSeconds: number;
  outcome: 'completed' | 'depleted';
  syncedToCloud?: boolean;
}

export interface LeaderboardPlayerRow {
  playerId: string;
  ownerUid: string;
  username: string;
  gamesPlayed: number;
  totalScore: number;
  totalTimeSeconds: number;
  avgScore: number;
  avgTimeSeconds: number;
  highestScore: number;
  bestTimeSeconds: number;
  bestAtp: number;
  updatedAtIso: string;
}

export interface PlayerAggregateStats {
  gamesPlayed: number;
  highestScore: number;
  bestTimeSeconds: number | null;
  avgScore: number;
  avgTimeSeconds: number;
}

export type TouchControlMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  muted: boolean;
  volume: number; // 0..1
  difficulty: DifficultyId;
  touchControls: TouchControlMode;
  reducedMotion: boolean;
}

export interface QuizResultEntry {
  answered: boolean;
  correct: boolean;
  selectedIndex: number;
}

export interface SavedProgress {
  stageIndex: StageIndex;
  difficulty: DifficultyId;
  atpCount: number;
  score: number;
  o2Delivered: number;
  co2Cleared: number;
  h2oMade: number;
  elapsedSeconds: number;
  updatedAtIso: string;
}

export interface SaveState {
  username: string;
  unlockedStages: StageIndex[];
  completedStages: StageIndex[];
  stageBestScores: Partial<Record<StageIndex, number>>;
  highestScore: number;
  highestAtp: number;
  currentProgress: SavedProgress | null;
  settings: GameSettings;
  quizResults: Partial<Record<StageIndex, QuizResultEntry>>;
  bestRuns: RunRecord[];
  personalHistory: RunRecord[];
}
