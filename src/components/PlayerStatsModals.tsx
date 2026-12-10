import { useMemo, useState } from 'react';
import {
  ArrowDown,
  Award,
  Clock,
  Edit3,
  History,
  LogOut,
  RefreshCw,
  Trophy,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { DIFFICULTIES } from '../data/respirationStages';
import {
  LeaderboardPlayerRow,
  PlayerAggregateStats,
  RunRecord,
} from '../types/game';
import { computePlayerStats, formatDuration } from '../utils/storage';
import { AccountAuthBox } from './AccountAuthBox';
import { AuthErrorNotice } from './AuthErrorNotice';

interface LeaderboardModalProps {
  players: LeaderboardPlayerRow[];
  loading: boolean;
  error: string | null;
  currentUsername: string;
  localStats: PlayerAggregateStats;
  authUser: User | null;
  onRefresh: () => void;
  onSignInGoogle: () => Promise<User | null>;
  onAuthChanged: (user: User | null) => void;
  onEditUsername: () => void;
  onClose: () => void;
}

export function LeaderboardModal({
  players,
  loading,
  error,
  currentUsername,
  localStats,
  authUser,
  onRefresh,
  onSignInGoogle,
  onAuthChanged,
  onEditUsername,
  onClose,
}: LeaderboardModalProps) {
  const myRowIndex = useMemo(() => {
    if (!authUser) return -1;
    return players.findIndex((p) => p.ownerUid === authUser.uid);
  }, [authUser, players]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-heading"
    >
      <div className="w-full max-w-4xl bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="leaderboard-heading"
                className="font-display text-xl font-bold text-slate-50"
              >
                Leaderboard
              </h2>
              <p className="text-xs text-slate-400">
                Players are ranked by Average Score across all games (not single-game high score).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Player Status / Cloud Sync Strip */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-400">Your Username:</span>
                <span className="font-semibold text-slate-100">
                  {currentUsername || 'Not Set'}
                </span>
                <button
                  type="button"
                  onClick={onEditUsername}
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 hover:underline cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Change</span>
                </button>
              </div>
              {authUser?.emailVerified && (
                <span className="text-emerald-300">
                  {myRowIndex >= 0
                    ? `Global Rank: #${myRowIndex + 1} (${players[myRowIndex].avgScore.toLocaleString(undefined, { maximumFractionDigits: 1 })} avg)`
                    : 'Finish a game to appear on the leaderboard'}
                </span>
              )}
            </div>

            {(!authUser || !authUser.emailVerified) && (
              <div className="space-y-3">
                {localStats.gamesPlayed > 0 && (
                  <p className="text-xs text-slate-400">
                    {`Local stats (${localStats.gamesPlayed} games): Avg Score ${localStats.avgScore.toLocaleString(undefined, { maximumFractionDigits: 1 })} · Avg Time ${formatDuration(localStats.avgTimeSeconds)}. Sign in to publish to the shared leaderboard.`}
                  </p>
                )}
                <AccountAuthBox
                  authUser={authUser}
                  usernameHint={currentUsername}
                  onSignInGoogle={onSignInGoogle}
                  onAuthChanged={onAuthChanged}
                />
              </div>
            )}
          </div>

          {error && <AuthErrorNotice message={error} />}

          {loading && players.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Loading global leaderboard...
            </div>
          ) : players.length === 0 ? (
            <div className="py-12 text-center space-y-2 bg-slate-900/50 border border-slate-800/80 rounded-xl">
              <p className="text-sm font-medium text-slate-200">
                No players ranked yet
              </p>
              <p className="text-xs text-slate-400">
                Sign in and complete a game to claim the #1 spot!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900/50">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-slate-900/90">
                    <th className="py-3 px-4 font-semibold">Rank</th>
                    <th className="py-3 px-4 font-semibold">Username</th>
                    <th className="py-3 px-3 font-semibold text-right">Games</th>
                    <th className="py-3 px-4 font-semibold text-right text-amber-300">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <span>Avg Score</span>
                        <ArrowDown className="w-3 h-3" />
                      </span>
                    </th>
                    <th className="py-3 px-4 font-semibold text-right">Avg Time</th>
                    <th className="py-3 px-4 font-semibold text-right">Highest Score</th>
                    <th className="py-3 px-4 font-semibold text-right">Best Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {players.map((player, index) => {
                    const isMe = authUser?.uid === player.ownerUid;
                    return (
                      <tr
                        key={player.playerId}
                        className={
                          isMe
                            ? 'bg-amber-400/10 text-slate-50'
                            : 'text-slate-200 hover:bg-slate-800/40'
                        }
                      >
                        <td className="py-3 px-4 font-mono tabular-nums font-semibold">
                          <span
                            className={
                              index === 0
                                ? 'text-amber-300'
                                : index === 1
                                ? 'text-slate-200'
                                : index === 2
                                ? 'text-amber-500'
                                : 'text-slate-400'
                            }
                          >
                            #{index + 1}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium">
                          <span>{player.username}</span>
                          {isMe && (
                            <span className="ml-2 text-[11px] font-semibold text-amber-300">
                              (You)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-400">
                          {player.gamesPlayed}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-amber-300">
                          {player.avgScore.toLocaleString(undefined, {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 1,
                          })}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-300">
                          {formatDuration(player.avgTimeSeconds)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-100">
                          {player.highestScore.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-300">
                          {formatDuration(player.bestTimeSeconds)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface PersonalGamesModalProps {
  username: string;
  runs: RunRecord[];
  loadingCloud: boolean;
  cloudError: string | null;
  authUser: User | null;
  onEditUsername: () => void;
  onSignInGoogle: () => Promise<User | null>;
  onAuthChanged: (user: User | null) => void;
  onSignOut: () => Promise<void>;
  onRefresh: () => void;
  onClose: () => void;
}

export function PersonalGamesModal({
  username,
  runs,
  loadingCloud,
  cloudError,
  authUser,
  onEditUsername,
  onSignInGoogle,
  onAuthChanged,
  onSignOut,
  onRefresh,
  onClose,
}: PersonalGamesModalProps) {
  const [signingOut, setSigningOut] = useState(false);
  const stats = useMemo(() => computePlayerStats(runs), [runs]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personal-games-heading"
    >
      <div className="w-full max-w-4xl bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-sky-400/15 border border-sky-400/30 text-sky-300 shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="personal-games-heading"
                className="font-display text-xl font-bold text-slate-50"
              >
                Personal Games
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>
                  Player: <strong className="text-slate-200">{username || 'Not Set'}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onEditUsername}
                  className="text-sky-300 hover:text-sky-200 hover:underline cursor-pointer"
                >
                  Change Username
                </button>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {stats.gamesPlayed} {stats.gamesPlayed === 1 ? 'game' : 'games'} recorded
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {authUser?.emailVerified && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loadingCloud}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            )}
            {authUser && (
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 border border-slate-700 rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close personal games"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* 4 Summary Stat Cards: Best Time, Highest Score, Avg Time, Avg Score */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Clock className="w-3.5 h-3.5 text-emerald-300" />
                <span>Best Time</span>
              </div>
              <div className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                {formatDuration(stats.bestTimeSeconds)}
              </div>
            </div>

            <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>Highest Score</span>
              </div>
              <div className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
                {stats.gamesPlayed > 0 ? stats.highestScore.toLocaleString() : '—'}
              </div>
            </div>

            <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Clock className="w-3.5 h-3.5 text-sky-300" />
                <span>Average Time</span>
              </div>
              <div className="font-mono text-2xl font-bold text-sky-300 tabular-nums">
                {stats.gamesPlayed > 0 ? formatDuration(stats.avgTimeSeconds) : '—'}
              </div>
            </div>

            <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Award className="w-3.5 h-3.5 text-amber-300" />
                <span>Average Score</span>
              </div>
              <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                {stats.gamesPlayed > 0
                  ? stats.avgScore.toLocaleString(undefined, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 1,
                    })
                  : '—'}
              </div>
            </div>
          </div>

          <AccountAuthBox
            authUser={authUser}
            usernameHint={username}
            onSignInGoogle={onSignInGoogle}
            onAuthChanged={onAuthChanged}
          />

          {cloudError && <AuthErrorNotice message={cloudError} />}

          {/* Complete Chronological History of All Played Games */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-100">
                All Played Games ({runs.length})
              </h3>
              <span className="text-xs text-slate-400">Newest first</span>
            </div>

            {runs.length === 0 ? (
              <div className="py-10 text-center space-y-1.5 bg-slate-900/50 border border-slate-800/80 rounded-xl">
                <p className="text-sm font-medium text-slate-200">
                  No games played yet
                </p>
                <p className="text-xs text-slate-400">
                  Play a run of ATP QUEST to see every score, time, and average tracked here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900/50">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 bg-slate-900/90">
                      <th className="py-2.5 px-4 font-semibold">#</th>
                      <th className="py-2.5 px-4 font-semibold">Date</th>
                      <th className="py-2.5 px-3 font-semibold">Pace</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Score</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Time</th>
                      <th className="py-2.5 px-3 font-semibold text-right">ATP</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {runs.map((run, idx) => {
                      const gameNum = runs.length - idx;
                      const formattedDate = (() => {
                        try {
                          return new Date(run.dateIso).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          });
                        } catch {
                          return run.dateIso;
                        }
                      })();

                      return (
                        <tr key={run.id} className="text-slate-200 hover:bg-slate-800/35">
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400">
                            {gameNum}
                          </td>
                          <td className="py-2.5 px-4 text-slate-300 whitespace-nowrap">
                            {formattedDate}
                          </td>
                          <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                            {DIFFICULTIES[run.difficulty]?.label ?? run.difficulty}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-amber-300">
                            {run.score.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-300">
                            {formatDuration(run.timeSeconds)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                            {run.atpTotal}/38
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <span
                              className={
                                run.outcome === 'completed'
                                  ? 'text-emerald-300 font-medium'
                                  : 'text-slate-400'
                              }
                            >
                              {run.outcome === 'completed' ? 'Completed' : 'Ended'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
