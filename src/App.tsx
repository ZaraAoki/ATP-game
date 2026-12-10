/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameStageView } from './components/GameStageView';
import { Header } from './components/Header';
import {
  BiologyGuideModal,
  HowToPlayModal,
  LevelSelectModal,
  SettingsModal,
} from './components/InfoModals';
import { LoadingScreen } from './components/LoadingScreen';
import {
  LeaderboardModal,
  PersonalGamesModal,
} from './components/PlayerStatsModals';
import { EndRunModal, StageSummaryModal } from './components/StageModals';
import { TitleMenu } from './components/TitleMenu';
import { UsernameModal } from './components/UsernameModal';
import { RespirationGameEngine } from './engine/gameEngine';
import {
  fetchLeaderboardPlayers,
  fetchPersonalGames,
  fetchPlayerProfile,
  recordRunToFirestore,
  savePlayerProfile,
  signInWithGoogle,
  signOutFromFirebase,
  subscribeToAuth,
  syncLocalRunsToCloud,
  updateLeaderboardUsername,
} from './firebase';
import {
  DifficultyId,
  GameSettings,
  GameState,
  HudSnapshot,
  LeaderboardPlayerRow,
  RunRecord,
  SaveState,
  StageIndex,
  StageSummaryData,
} from './types/game';
import { soundEngine } from './utils/sound';
import {
  clearSaveState,
  computePlayerStats,
  loadSaveState,
  mergeSaveStates,
  persistSaveState,
  sanitizeDisplayNameToUsername,
} from './utils/storage';

const INITIAL_HUD: HudSnapshot = {
  stageIndex: 0,
  playerRole: 'oxygen',
  atpCount: 0,
  score: 0,
  o2Delivered: 0,
  co2Cleared: 0,
  h2oMade: 0,
  integrity: 100,
  diaphragmPull: 15,
  heartbeatCharge: 0,
  actionCooldownRatio: 0,
  actionButtonLabel: 'Inhale (Hold Space)',
  combo: 1,
  statusNote: 'Hold Space or hold "Inhale" to pull the diaphragm down and catch 6 O₂!',
  objectives: [],
  elapsedSeconds: 0,
};

type PendingAction =
  | { type: 'start' }
  | { type: 'continue' }
  | { type: 'level'; stage: StageIndex }
  | null;

export default function App() {
  const [assetsReady, setAssetsReady] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [stageSummary, setStageSummary] = useState<StageSummaryData | null>(null);

  const [levelSelectOpen, setLevelSelectOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState<StageIndex | null>(null);
  const [howToOpen, setHowToOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [personalGamesOpen, setPersonalGamesOpen] = useState(false);

  const [usernamePromptOpen, setUsernamePromptOpen] = useState(false);
  const [usernameRequired, setUsernameRequired] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [leaderboardPlayers, setLeaderboardPlayers] = useState<LeaderboardPlayerRow[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  const [cloudPersonalRuns, setCloudPersonalRuns] = useState<RunRecord[]>([]);
  const [personalCloudLoading, setPersonalCloudLoading] = useState(false);
  const [personalCloudError, setPersonalCloudError] = useState<string | null>(null);

  const difficultyRef = useRef<DifficultyId>(saveState.settings.difficulty);
  const usernameRef = useRef<string>(saveState.username);
  const authUserRef = useRef<User | null>(null);
  const personalHistoryRef = useRef<RunRecord[]>(saveState.personalHistory);
  const saveStateRef = useRef<SaveState>(saveState);
  const syncingUidRef = useRef<string | null>(null);
  const cloudHydratedUidRef = useRef<string | null>(null);
  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudDirtyRef = useRef(false);

  useEffect(() => {
    saveStateRef.current = saveState;
  }, [saveState]);

  useEffect(() => {
    difficultyRef.current = saveState.settings.difficulty;
  }, [saveState.settings.difficulty]);

  useEffect(() => {
    usernameRef.current = saveState.username;
  }, [saveState.username]);

  useEffect(() => {
    personalHistoryRef.current = saveState.personalHistory;
  }, [saveState.personalHistory]);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  // Prompt user for username on first launch once loading completes
  useEffect(() => {
    if (!assetsReady) return;
    if (!saveState.username.trim()) {
      setUsernameRequired(true);
      setUsernamePromptOpen(true);
    } else if (usernameRequired) {
      setUsernameRequired(false);
      setUsernamePromptOpen(false);
    }
  }, [assetsReady, saveState.username, usernameRequired]);

  // Persist saveState whenever it updates
  useEffect(() => {
    persistSaveState(saveState);
  }, [saveState]);

  // Sync audio & reduced motion settings with engines
  useEffect(() => {
    soundEngine.setMuted(saveState.settings.muted);
    soundEngine.setVolume(saveState.settings.volume);
  }, [saveState.settings.muted, saveState.settings.volume]);

  const updateSave = useCallback((updater: (prev: SaveState) => SaveState) => {
    setSaveState((prev) => updater(prev));
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const rows = await fetchLeaderboardPlayers();
      setLeaderboardPlayers(rows);
    } catch (err) {
      setLeaderboardError(
        err instanceof Error ? err.message : 'Unable to load leaderboard right now.'
      );
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const refreshPersonalCloud = useCallback(async (uid: string) => {
    setPersonalCloudLoading(true);
    setPersonalCloudError(null);
    try {
      const runs = await fetchPersonalGames(uid);
      setCloudPersonalRuns(runs);
    } catch (err) {
      setPersonalCloudError(
        err instanceof Error ? err.message : 'Unable to sync personal games from cloud.'
      );
    } finally {
      setPersonalCloudLoading(false);
    }
  }, []);

  const hydrateAndSyncUser = useCallback(
    async (user: User) => {
      if (!user.emailVerified || syncingUidRef.current === user.uid) return;
      syncingUidRef.current = user.uid;
      try {
        const cloudProfile = await fetchPlayerProfile(user.uid);
        const fallbackGoogleName =
          sanitizeDisplayNameToUsername(user.displayName) || 'Biology Explorer';
        let mergedAfterCloud = saveStateRef.current;

        if (cloudProfile) {
          mergedAfterCloud = mergeSaveStates(saveStateRef.current, cloudProfile);
          if (!mergedAfterCloud.username.trim()) {
            mergedAfterCloud = {
              ...mergedAfterCloud,
              username: fallbackGoogleName,
            };
          }
          updateSave((prev) => {
            const next = mergeSaveStates(prev, cloudProfile);
            return next.username.trim()
              ? next
              : { ...next, username: fallbackGoogleName };
          });
        } else if (!saveStateRef.current.username.trim()) {
          mergedAfterCloud = {
            ...saveStateRef.current,
            username: fallbackGoogleName,
          };
          updateSave((prev) =>
            prev.username.trim()
              ? prev
              : { ...prev, username: fallbackGoogleName }
          );
        }

        cloudHydratedUidRef.current = user.uid;

        if (mergedAfterCloud.username.trim()) {
          await savePlayerProfile(user.uid, mergedAfterCloud);
        }

        const activeName =
          mergedAfterCloud.username.trim() ||
          sanitizeDisplayNameToUsername(user.displayName) ||
          'Biology Explorer';
        const unsynced = personalHistoryRef.current.filter((r) => !r.syncedToCloud);
        if (unsynced.length > 0) {
          const syncedIds = await syncLocalRunsToCloud(
            user.uid,
            activeName,
            unsynced
          );
          if (syncedIds.length > 0) {
            const syncedSet = new Set(syncedIds);
            updateSave((prev) => ({
              ...prev,
              personalHistory: prev.personalHistory.map((item) =>
                syncedSet.has(item.id) ? { ...item, syncedToCloud: true } : item
              ),
              bestRuns: prev.bestRuns.map((item) =>
                syncedSet.has(item.id) ? { ...item, syncedToCloud: true } : item
              ),
            }));
          }
        }

        await refreshPersonalCloud(user.uid);
        await refreshLeaderboard();
      } catch (err) {
        setPersonalCloudError(
          err instanceof Error ? err.message : 'Cloud sync encountered an issue.'
        );
      }
    },
    [refreshLeaderboard, refreshPersonalCloud, updateSave]
  );

  // Subscribe to Firebase Auth & hydrate/sync full account profile + personal runs
  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      setAuthUser(user);
      if (!user) {
        syncingUidRef.current = null;
        cloudHydratedUidRef.current = null;
        setCloudPersonalRuns([]);
        return;
      }

      if (user.emailVerified) {
        void hydrateAndSyncUser(user);
      }
    });
    return unsubscribe;
  }, [hydrateAndSyncUser]);

  // Debounced sync of full account saveState to Firestore + flush when leaving/closing tab
  useEffect(() => {
    if (!authUser?.uid || !authUser.emailVerified) return;
    if (cloudHydratedUidRef.current !== authUser.uid) return;
    if (!saveState.username.trim()) return;

    cloudDirtyRef.current = true;
    if (cloudSaveTimerRef.current) {
      clearTimeout(cloudSaveTimerRef.current);
    }

    const uid = authUser.uid;
    cloudSaveTimerRef.current = setTimeout(() => {
      cloudDirtyRef.current = false;
      void savePlayerProfile(uid, saveStateRef.current).catch(() => {
        // Error already logged by handleFirestoreError
      });
    }, 500);

    return () => {
      if (cloudSaveTimerRef.current) {
        clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [authUser, saveState]);

  useEffect(() => {
    const flushCloudSave = () => {
      const user = authUserRef.current;
      if (
        !user?.uid ||
        !user.emailVerified ||
        cloudHydratedUidRef.current !== user.uid ||
        !cloudDirtyRef.current ||
        !saveStateRef.current.username.trim()
      ) {
        return;
      }
      cloudDirtyRef.current = false;
      if (cloudSaveTimerRef.current) {
        clearTimeout(cloudSaveTimerRef.current);
        cloudSaveTimerRef.current = null;
      }
      void savePlayerProfile(user.uid, saveStateRef.current).catch(() => {});
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushCloudSave();
      }
    };

    window.addEventListener('beforeunload', flushCloudSave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushCloudSave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Load leaderboard & personal cloud data when modals open
  useEffect(() => {
    if (leaderboardOpen) {
      void refreshLeaderboard();
    }
  }, [leaderboardOpen, refreshLeaderboard]);

  useEffect(() => {
    if (personalGamesOpen && authUser?.uid) {
      void refreshPersonalCloud(authUser.uid);
    }
  }, [authUser?.uid, personalGamesOpen, refreshPersonalCloud]);

  const recordFinishedRun = useCallback(
    (
      summary: StageSummaryData,
      outcome: 'completed' | 'depleted',
      totalTimeSeconds: number
    ) => {
      const activeName = usernameRef.current.trim() || 'Biology Explorer';
      const entry: RunRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        username: activeName,
        dateIso: new Date().toISOString(),
        difficulty: difficultyRef.current,
        atpTotal: summary.totalAtp,
        score: summary.totalScore,
        o2Delivered: summary.o2Delivered,
        timeSeconds: totalTimeSeconds,
        outcome,
        syncedToCloud: false,
      };

      updateSave((prev) => {
        const nextHistory = [entry, ...prev.personalHistory].slice(0, 200);
        const nextBestRuns =
          outcome === 'completed'
            ? [entry, ...prev.bestRuns]
                .sort((a, b) => b.score - a.score)
                .slice(0, 12)
            : prev.bestRuns;

        return {
          ...prev,
          highestScore: Math.max(prev.highestScore, summary.totalScore),
          highestAtp: Math.max(prev.highestAtp, summary.totalAtp),
          bestRuns: nextBestRuns,
          personalHistory: nextHistory,
        };
      });

      const currentUser = authUserRef.current;
      if (currentUser && currentUser.emailVerified) {
        void (async () => {
          try {
            await recordRunToFirestore(currentUser.uid, activeName, entry);
            updateSave((prev) => ({
              ...prev,
              personalHistory: prev.personalHistory.map((item) =>
                item.id === entry.id ? { ...item, syncedToCloud: true } : item
              ),
              bestRuns: prev.bestRuns.map((item) =>
                item.id === entry.id ? { ...item, syncedToCloud: true } : item
              ),
            }));
            await refreshPersonalCloud(currentUser.uid);
            await refreshLeaderboard();
          } catch (err) {
            setPersonalCloudError(
              err instanceof Error ? err.message : 'Unable to save run to cloud.'
            );
          }
        })();
      }
    },
    [refreshLeaderboard, refreshPersonalCloud, updateSave]
  );

  const recordStageCompletion = useCallback(
    (summary: StageSummaryData, isVictory: boolean, totalTimeSeconds: number) => {
      updateSave((prev) => {
        const nextStage = Math.min(4, summary.stageIndex + 1) as StageIndex;
        const unlocked = Array.from(
          new Set<StageIndex>([...prev.unlockedStages, summary.stageIndex, nextStage])
        ).sort((a, b) => a - b);
        const completed = Array.from(
          new Set<StageIndex>([...prev.completedStages, summary.stageIndex])
        ).sort((a, b) => a - b);

        const prevBestStage = prev.stageBestScores[summary.stageIndex] ?? 0;
        const stageBestScores = {
          ...prev.stageBestScores,
          [summary.stageIndex]: Math.max(prevBestStage, summary.stageScore),
        };

        return {
          ...prev,
          unlockedStages: unlocked,
          completedStages: completed,
          stageBestScores,
          highestScore: Math.max(prev.highestScore, summary.totalScore),
          highestAtp: Math.max(prev.highestAtp, summary.totalAtp),
          currentProgress: isVictory
            ? null
            : {
                stageIndex: nextStage,
                difficulty: difficultyRef.current,
                atpCount: summary.totalAtp,
                score: summary.totalScore,
                o2Delivered: summary.o2Delivered,
                co2Cleared: summary.co2Cleared,
                h2oMade: summary.h2oMade,
                elapsedSeconds: totalTimeSeconds,
                updatedAtIso: new Date().toISOString(),
              },
        };
      });
    },
    [updateSave]
  );

  const engine = useMemo(() => {
    const instance = new RespirationGameEngine({
      onHudUpdate: (snapshot) => setHud(snapshot),
      onStageComplete: (summary) => {
        setStageSummary(summary);
        setGameState('STAGE_SUMMARY');
        recordStageCompletion(summary, false, instance.getTotalTimeSeconds());
      },
      onGameOver: (summary) => {
        setStageSummary(summary);
        setGameState('GAME_OVER');
        const totalTime = instance.getTotalTimeSeconds();
        updateSave((prev) => ({
          ...prev,
          highestScore: Math.max(prev.highestScore, summary.totalScore),
          currentProgress: instance.getProgressSnapshot(),
        }));
        recordFinishedRun(summary, 'depleted', totalTime);
      },
      onVictory: (summary) => {
        setStageSummary(summary);
        setGameState('VICTORY');
        const totalTime = instance.getTotalTimeSeconds();
        recordStageCompletion(summary, true, totalTime);
        recordFinishedRun(summary, 'completed', totalTime);
      },
    });
    return instance;
  }, [recordFinishedRun, recordStageCompletion, updateSave]);

  useEffect(() => {
    engine.setReducedMotion(saveState.settings.reducedMotion);
  }, [engine, saveState.settings.reducedMotion]);

  const executeStartGame = useCallback(() => {
    setStageSummary(null);
    setLevelSelectOpen(false);
    engine.startNewRun(difficultyRef.current);
    updateSave((prev) => ({
      ...prev,
      currentProgress: engine.getProgressSnapshot(),
    }));
    setGameState('PLAYING');
  }, [engine, updateSave]);

  const executeContinueGame = useCallback(() => {
    if (!saveState.currentProgress) {
      executeStartGame();
      return;
    }
    setStageSummary(null);
    setLevelSelectOpen(false);
    engine.restoreFromSaved(saveState.currentProgress);
    setGameState('PLAYING');
  }, [engine, executeStartGame, saveState.currentProgress]);

  const executeStartLevel = useCallback(
    (stage: StageIndex) => {
      setStageSummary(null);
      setLevelSelectOpen(false);
      engine.startAtStage(stage, difficultyRef.current);
      updateSave((prev) => ({
        ...prev,
        currentProgress: engine.getProgressSnapshot(),
      }));
      setGameState('PLAYING');
    },
    [engine, updateSave]
  );

  const handleStartGame = useCallback(() => {
    if (!usernameRef.current.trim()) {
      setPendingAction({ type: 'start' });
      setUsernameRequired(false);
      setUsernamePromptOpen(true);
      return;
    }
    executeStartGame();
  }, [executeStartGame]);

  const handleContinueGame = useCallback(() => {
    if (!usernameRef.current.trim()) {
      setPendingAction({ type: 'continue' });
      setUsernameRequired(false);
      setUsernamePromptOpen(true);
      return;
    }
    executeContinueGame();
  }, [executeContinueGame]);

  const handleStartLevel = useCallback(
    (stage: StageIndex) => {
      if (!usernameRef.current.trim()) {
        setPendingAction({ type: 'level', stage });
        setUsernameRequired(false);
        setUsernamePromptOpen(true);
        return;
      }
      executeStartLevel(stage);
    },
    [executeStartLevel]
  );

  const handleSaveUsername = useCallback(
    (cleanedUsername: string) => {
      usernameRef.current = cleanedUsername;
      updateSave((prev) => ({
        ...prev,
        username: cleanedUsername,
      }));
      setUsernamePromptOpen(false);
      setUsernameRequired(false);

      const currentUser = authUserRef.current;
      if (currentUser && currentUser.emailVerified) {
        void (async () => {
          try {
            await updateLeaderboardUsername(currentUser.uid, cleanedUsername);
            if (leaderboardOpen) {
              await refreshLeaderboard();
            }
          } catch {
            // Non-blocking if leaderboard profile doesn't exist yet
          }
        })();
      }

      if (pendingAction) {
        const next = pendingAction;
        setPendingAction(null);
        if (next.type === 'start') executeStartGame();
        else if (next.type === 'continue') executeContinueGame();
        else if (next.type === 'level') executeStartLevel(next.stage);
      }
    },
    [
      executeContinueGame,
      executeStartGame,
      executeStartLevel,
      leaderboardOpen,
      pendingAction,
      refreshLeaderboard,
      updateSave,
    ]
  );

  const handleOpenEditUsername = useCallback(() => {
    setPendingAction(null);
    setUsernameRequired(false);
    setUsernamePromptOpen(true);
  }, []);

  const handlePauseToggle = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') {
        updateSave((s) => ({
          ...s,
          currentProgress: engine.getProgressSnapshot(),
        }));
        return 'PAUSED';
      }
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, [engine, updateSave]);

  const handleReturnHome = useCallback(() => {
    if (gameState === 'PLAYING' || gameState === 'PAUSED') {
      updateSave((s) => ({
        ...s,
        currentProgress: engine.getProgressSnapshot(),
      }));
    }
    setStageSummary(null);
    setGameState('TITLE_MENU');
  }, [engine, gameState, updateSave]);

  const handleHeaderPrimaryAction = useCallback(() => {
    if (gameState === 'TITLE_MENU') {
      handleStartGame();
    } else if (gameState === 'PLAYING' || gameState === 'PAUSED') {
      handlePauseToggle();
    } else {
      handleStartGame();
    }
  }, [gameState, handlePauseToggle, handleStartGame]);

  const handleNextStage = useCallback(
    (nextStage: StageIndex) => {
      setStageSummary(null);
      engine.advanceToStage(nextStage);
      updateSave((prev) => ({
        ...prev,
        currentProgress: engine.getProgressSnapshot(),
      }));
      setGameState('PLAYING');
    },
    [engine, updateSave]
  );

  const handleRetryStage = useCallback(() => {
    setStageSummary(null);
    engine.retryCurrentStage();
    setGameState('PLAYING');
  }, [engine]);

  const handleAnswerQuiz = useCallback(
    (stageIndex: StageIndex, selectedIndex: number, correct: boolean) => {
      updateSave((prev) => {
        const alreadyAnswered = prev.quizResults[stageIndex]?.answered;
        const bonus = !alreadyAnswered && correct ? 100 : 0;
        const updatedScore = (stageSummary?.totalScore ?? prev.highestScore) + bonus;
        return {
          ...prev,
          highestScore: Math.max(prev.highestScore, updatedScore),
          quizResults: {
            ...prev.quizResults,
            [stageIndex]: {
              answered: true,
              correct,
              selectedIndex,
            },
          },
        };
      });
    },
    [stageSummary?.totalScore, updateSave]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      updateSave((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
      }));
    },
    [updateSave]
  );

  const handleUnlockAllLevels = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      unlockedStages: [0, 1, 2, 3, 4],
    }));
  }, [updateSave]);

  const handleResetProgress = useCallback(() => {
    const fresh = clearSaveState();
    setSaveState(fresh);
  }, []);

  const handleGoogleSignIn = useCallback(async (): Promise<User | null> => {
    return signInWithGoogle();
  }, []);

  const handleAuthChanged = useCallback(
    (user: User | null) => {
      setAuthUser(user);
      if (user?.emailVerified) {
        void hydrateAndSyncUser(user);
      }
    },
    [hydrateAndSyncUser]
  );

  const handleGoogleSignOut = useCallback(async () => {
    await signOutFromFirebase();
  }, []);

  // Merge cloud personal games with any unsynced local games so history is complete
  const mergedPersonalRuns = useMemo(() => {
    if (!authUser) {
      return saveState.personalHistory;
    }
    const unsyncedLocal = saveState.personalHistory.filter((r) => !r.syncedToCloud);
    return [...unsyncedLocal, ...cloudPersonalRuns];
  }, [authUser, cloudPersonalRuns, saveState.personalHistory]);

  const localStats = useMemo(
    () => computePlayerStats(mergedPersonalRuns),
    [mergedPersonalRuns]
  );

  if (!assetsReady) {
    return <LoadingScreen onReady={() => setAssetsReady(true)} />;
  }

  return (
    <div className="min-h-screen bg-[#0A1120] text-slate-100 flex flex-col">
      <Header
        gameState={gameState}
        onOpenLeaderboard={() => setLeaderboardOpen(true)}
        onOpenPersonalGames={() => setPersonalGamesOpen(true)}
        onOpenLevelSelect={() => setLevelSelectOpen(true)}
        onOpenBiologyGuide={() => setGuideOpen(hud.stageIndex)}
        onOpenSettings={() => setSettingsOpen(true)}
        onPrimaryAction={handleHeaderPrimaryAction}
        onReturnHome={handleReturnHome}
      />

      <div className="flex-1">
        {gameState === 'TITLE_MENU' ? (
          <TitleMenu
            saveState={saveState}
            difficulty={saveState.settings.difficulty}
            onSelectDifficulty={(d) => handleUpdateSettings({ difficulty: d })}
            onStartGame={handleStartGame}
            onContinueGame={handleContinueGame}
            onStartLevel={handleStartLevel}
            onEditUsername={handleOpenEditUsername}
            onOpenLeaderboard={() => setLeaderboardOpen(true)}
            onOpenPersonalGames={() => setPersonalGamesOpen(true)}
            onOpenLevelSelect={() => setLevelSelectOpen(true)}
            onOpenBiologyGuide={(s) => setGuideOpen(s ?? 0)}
            onOpenHowToPlay={() => setHowToOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <GameStageView
            engine={engine}
            gameState={gameState}
            hud={hud}
            touchControlMode={saveState.settings.touchControls}
            onPauseToggle={handlePauseToggle}
            onRestartStage={handleRetryStage}
            onReturnMenu={handleReturnHome}
          />
        )}
      </div>

      {/* Stage Summary & Checkpoint Quiz Modal */}
      {gameState === 'STAGE_SUMMARY' && stageSummary && (
        <StageSummaryModal
          summary={stageSummary}
          existingQuizResult={saveState.quizResults[stageSummary.stageIndex]}
          onAnswerQuiz={handleAnswerQuiz}
          onNextStage={handleNextStage}
        />
      )}

      {/* Mission Complete / Game Over Modal */}
      {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && stageSummary && (
        <EndRunModal
          variant={gameState === 'VICTORY' ? 'victory' : 'gameover'}
          summary={stageSummary}
          highestScore={saveState.highestScore}
          totalTime={engine.getTotalTimeSeconds()}
          onRetryStage={handleRetryStage}
          onPlayAgain={handleStartGame}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onOpenPersonalGames={() => setPersonalGamesOpen(true)}
          onReturnMenu={handleReturnHome}
        />
      )}

      {/* Leaderboard Modal */}
      {leaderboardOpen && (
        <LeaderboardModal
          players={leaderboardPlayers}
          loading={leaderboardLoading}
          error={leaderboardError}
          currentUsername={saveState.username}
          localStats={localStats}
          authUser={authUser}
          onRefresh={() => void refreshLeaderboard()}
          onSignInGoogle={handleGoogleSignIn}
          onAuthChanged={handleAuthChanged}
          onEditUsername={handleOpenEditUsername}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}

      {/* Personal Games Modal */}
      {personalGamesOpen && (
        <PersonalGamesModal
          username={saveState.username}
          runs={mergedPersonalRuns}
          loadingCloud={personalCloudLoading}
          cloudError={personalCloudError}
          authUser={authUser}
          onEditUsername={handleOpenEditUsername}
          onSignInGoogle={handleGoogleSignIn}
          onAuthChanged={handleAuthChanged}
          onSignOut={handleGoogleSignOut}
          onRefresh={() => {
            if (authUser?.uid) void refreshPersonalCloud(authUser.uid);
          }}
          onClose={() => setPersonalGamesOpen(false)}
        />
      )}

      {/* Username Prompt Modal */}
      {usernamePromptOpen && (
        <UsernameModal
          currentUsername={saveState.username}
          authUser={authUser}
          requireUsername={usernameRequired}
          submitLabel={pendingAction ? 'Save & Play' : 'Save Username'}
          onSaveUsername={handleSaveUsername}
          onSignInGoogle={handleGoogleSignIn}
          onAuthChanged={handleAuthChanged}
          onClose={() => {
            setUsernamePromptOpen(false);
            setPendingAction(null);
          }}
        />
      )}

      {/* Level Select, Biology Guide, How to Play, and Settings Modals */}
      {levelSelectOpen && (
        <LevelSelectModal
          saveState={saveState}
          onSelectLevel={handleStartLevel}
          onUnlockAll={handleUnlockAllLevels}
          onClose={() => setLevelSelectOpen(false)}
        />
      )}

      {guideOpen !== null && (
        <BiologyGuideModal
          initialStage={guideOpen}
          onClose={() => setGuideOpen(null)}
        />
      )}

      {howToOpen && <HowToPlayModal onClose={() => setHowToOpen(false)} />}

      {settingsOpen && (
        <SettingsModal
          saveState={saveState}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
