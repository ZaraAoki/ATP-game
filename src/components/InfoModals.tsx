import { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Play,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DIFFICULTIES,
  MASTER_EQUATION,
  RESPIRATION_STAGES,
} from '../data/respirationStages';
import {
  DifficultyId,
  GameSettings,
  SaveState,
  StageIndex,
  TouchControlMode,
} from '../types/game';
import { ResilientImage } from './ResilientImage';

interface LevelSelectModalProps {
  saveState: SaveState;
  onSelectLevel: (stage: StageIndex) => void;
  onUnlockAll: () => void;
  onClose: () => void;
}

export function LevelSelectModal({
  saveState,
  onSelectLevel,
  onUnlockAll,
  onClose,
}: LevelSelectModalProps) {
  const allUnlocked = saveState.unlockedStages.length >= 5;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-select-heading"
    >
      <div className="w-full max-w-3xl bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="level-select-heading"
              className="font-display text-xl font-bold text-slate-50"
            >
              Level Select
            </h2>
            <p className="text-xs text-slate-400">
              {`${saveState.completedStages.length} of 5 levels completed · Best Score ${saveState.highestScore.toLocaleString()}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!allUnlocked && (
              <button
                type="button"
                onClick={onUnlockAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-300 hover:text-sky-200 bg-slate-800/80 border border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Unlock All</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close level select"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-3">
          {RESPIRATION_STAGES.map((stage) => {
            const unlocked = saveState.unlockedStages.includes(stage.index);
            const completed = saveState.completedStages.includes(stage.index);
            const quiz = saveState.quizResults[stage.index];
            const bestStage = saveState.stageBestScores[stage.index];

            return (
              <div
                key={stage.id}
                className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border ${
                  unlocked
                    ? 'bg-slate-900/75 border-slate-800'
                    : 'bg-slate-900/35 border-slate-800/60 opacity-75'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-800 bg-slate-950 shrink-0">
                    <ResilientImage
                      src={stage.imagePath}
                      alt={stage.name}
                      className={`w-full h-full object-cover ${
                        unlocked ? '' : 'grayscale'
                      }`}
                      fallbackLabel={stage.name}
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span
                        className={
                          stage.playerRole === 'glucose'
                            ? 'text-emerald-300 font-medium'
                            : 'text-sky-300 font-medium'
                        }
                      >
                        {stage.playerRole === 'glucose' ? 'Glucose' : 'Oxygen'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{stage.location}</span>
                      {completed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Completed</span>
                          </span>
                        </>
                      )}
                      {quiz?.answered && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              quiz.correct ? 'text-amber-300' : 'text-slate-400'
                            }
                          >
                            {quiz.correct ? 'Quiz Passed' : 'Quiz Reviewed'}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-100">
                      {`0${stage.index + 1}. ${stage.name}`}
                    </h3>
                    {bestStage !== undefined && (
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {`Best Level Score: ${bestStage.toLocaleString()}`}
                      </div>
                    )}
                  </div>
                </div>

                <div className="shrink-0 w-full sm:w-auto flex justify-end">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectLevel(stage.index)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{completed ? 'Replay' : 'Play'}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-400 bg-slate-800/60 rounded-lg">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Complete Previous</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface BiologyGuideModalProps {
  initialStage: StageIndex;
  onClose: () => void;
}

export function BiologyGuideModal({
  initialStage,
  onClose,
}: BiologyGuideModalProps) {
  const [activeStage, setActiveStage] = useState<StageIndex>(initialStage);
  const stage = RESPIRATION_STAGES[activeStage];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-heading"
    >
      <div className="w-full max-w-3xl bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <h2 id="guide-heading" className="font-display text-xl font-bold text-slate-50">
            Biology Guide
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close biology guide"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Interactive 5-Stage Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl">
            {RESPIRATION_STAGES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveStage(s.index)}
                className={`px-2.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer truncate ${
                  activeStage === s.index
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                {`0${s.index + 1}. ${s.name.split(' ')[0]}`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
            <div className="sm:col-span-5 aspect-square rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
              <ResilientImage
                src={stage.imagePath}
                alt={stage.name}
                className="w-full h-full object-cover"
                fallbackLabel={stage.name}
              />
            </div>

            <div className="sm:col-span-7 space-y-4">
              <div className="space-y-1">
                <div className="text-xs text-sky-300 font-medium">
                  {`${stage.location} · ${stage.controllingLabel}`}
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-50">
                  {stage.name}
                </h3>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400 mb-1">
                  What Happens Here
                </div>
                <div className="font-mono text-xs text-amber-200 leading-relaxed">
                  {stage.equationStep}
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                {stage.scienceSummary}
              </p>

              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3.5 space-y-1">
                <div className="text-xs font-semibold text-emerald-300">
                  How You Play This Step
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {stage.miniGameHint}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-3 text-center">
            <span className="text-xs text-slate-400 mr-2">Overall Equation:</span>
            <span className="font-mono text-xs text-amber-200">{MASTER_EQUATION}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface HowToPlayModalProps {
  onClose: () => void;
}

export function HowToPlayModal({ onClose }: HowToPlayModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-heading"
    >
      <div className="w-full max-w-xl bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 id="howto-heading" className="font-display text-xl font-bold text-slate-50">
            How to Play ATP QUEST
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm text-slate-300">
          <div className="space-y-2">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Desktop &amp; Mobile Controls
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Use <span className="font-mono text-slate-100">WASD</span> or{' '}
              <span className="font-mono text-slate-100">Arrow Keys</span>, click and drag on
              the game viewport, or use the on-screen touch D-Pad on phones and tablets. Press{' '}
              <span className="font-mono text-sky-300">Space</span> (or tap the action button)
              to inhale air, boost on heartbeats, or dash past hazards.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Your 5-Level Mission
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
              <li>
                <span className="text-sky-300 font-semibold">Levels 1–4 (Oxygen):</span>{' '}
                Pull the diaphragm down to breathe in, navigate the bronchi and bronchioles,
                diffuse oxygen into red blood cells at the alveoli, and surf the bloodstream to
                a waiting body cell.
              </li>
              <li>
                <span className="text-emerald-300 font-semibold">Level 5 (Glucose):</span>{' '}
                Play as Glucose inside the cell! Meet your delivered O₂, collect the cytoplasm
                spark, and power the mitochondria to release carbon dioxide, water, and 38 ATP.
              </li>
            </ul>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  saveState: SaveState;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  saveState,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const { settings, bestRuns } = saveState;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-heading"
    >
      <div className="w-full max-w-2xl bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <h2 id="settings-heading" className="font-display text-xl font-bold text-slate-50">
            Settings &amp; Saved Progress
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Audio */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-100">Sound Effects</div>
                <div className="text-xs text-slate-400">
                  Synthesized Web Audio feedback for pickups and heartbeats
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  settings.muted
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                }`}
              >
                {settings.muted ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Enabled</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Master Volume</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(settings.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                onChange={(e) =>
                  onUpdateSettings({ volume: Number(e.target.value) / 100 })
                }
                aria-label="Master Volume"
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Touch Controls & Reduced Motion */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-800/80">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                On-Screen Touch D-Pad
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
                {(['auto', 'on', 'off'] as TouchControlMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ touchControls: mode })}
                    className={`py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${
                      settings.touchControls === mode
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                Visual Effects
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ reducedMotion: !settings.reducedMotion })
                }
                className={`w-full py-2 px-3 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                  settings.reducedMotion
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                {settings.reducedMotion
                  ? 'Reduced Motion: On'
                  : 'Reduced Motion: Off'}
              </button>
            </div>
          </div>

          {/* Default Pace */}
          <div className="space-y-2 pt-4 border-t border-slate-800/80">
            <div className="text-xs font-semibold text-slate-200">
              Default Activity Pace
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl">
              {(['guided', 'standard', 'sprint'] as DifficultyId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ difficulty: id })}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    settings.difficulty === id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {DIFFICULTIES[id].label}
                </button>
              ))}
            </div>
          </div>

          {/* Recent Best Runs */}
          <div className="space-y-2 pt-4 border-t border-slate-800/80">
            <div className="text-xs font-semibold text-slate-200">
              Saved High Scores
            </div>
            {bestRuns.length === 0 ? (
              <p className="text-xs text-slate-400">
                No completed runs saved yet. Finish a run to record your score!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="pb-2 font-medium">Pace</th>
                      <th className="pb-2 font-medium">ATP</th>
                      <th className="pb-2 font-medium">Score</th>
                      <th className="pb-2 font-medium">O₂</th>
                      <th className="pb-2 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {bestRuns.slice(0, 5).map((r) => (
                      <tr key={r.id} className="text-slate-200">
                        <td className="py-2">{DIFFICULTIES[r.difficulty].label}</td>
                        <td className="py-2 font-mono tabular-nums text-amber-300">
                          {r.atpTotal}/38
                        </td>
                        <td className="py-2 font-mono tabular-nums font-semibold">
                          {r.score.toLocaleString()}
                        </td>
                        <td className="py-2 font-mono tabular-nums text-sky-300">
                          {r.o2Delivered}
                        </td>
                        <td className="py-2 font-mono tabular-nums text-slate-400">
                          {r.timeSeconds}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Reset Saved Progress */}
          <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              Progress, quiz scores, and settings are saved automatically in your browser.
            </span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/15 border border-red-500/30 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Saved Data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
