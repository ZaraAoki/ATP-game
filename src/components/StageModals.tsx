import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Trophy,
  AlertOctagon,
  XCircle,
} from 'lucide-react';
import { MASTER_EQUATION, RESPIRATION_STAGES } from '../data/respirationStages';
import { QuizResultEntry, StageIndex, StageSummaryData } from '../types/game';
import { ResilientImage } from './ResilientImage';

interface StageSummaryModalProps {
  summary: StageSummaryData;
  existingQuizResult?: QuizResultEntry;
  onAnswerQuiz: (
    stageIndex: StageIndex,
    selectedIndex: number,
    correct: boolean
  ) => void;
  onNextStage: (nextIndex: StageIndex) => void;
}

export function StageSummaryModal({
  summary,
  existingQuizResult,
  onAnswerQuiz,
  onNextStage,
}: StageSummaryModalProps) {
  const currentMeta = RESPIRATION_STAGES[summary.stageIndex];
  const nextIndex = Math.min(4, summary.stageIndex + 1) as StageIndex;
  const nextMeta = RESPIRATION_STAGES[nextIndex];

  const [selectedIdx, setSelectedIdx] = useState<number | null>(
    existingQuizResult?.answered ? existingQuizResult.selectedIndex : null
  );

  const answered = selectedIdx !== null;
  const isCorrect = selectedIdx === currentMeta.quiz.correctIndex;

  const handleSelectOption = (idx: number) => {
    if (answered) return;
    setSelectedIdx(idx);
    onAnswerQuiz(
      summary.stageIndex,
      idx,
      idx === currentMeta.quiz.correctIndex
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-complete-heading"
    >
      <div className="w-full max-w-2xl bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="grid grid-cols-1 sm:grid-cols-12">
          <div className="sm:col-span-4 bg-slate-900 border-b sm:border-b-0 sm:border-r border-slate-800">
            <ResilientImage
              src={currentMeta.imagePath}
              alt={currentMeta.name}
              className="w-full h-44 sm:h-full object-cover"
              fallbackLabel={currentMeta.name}
            />
          </div>
          <div className="sm:col-span-8 p-6 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-emerald-300">
                {`Level ${summary.stageIndex + 1} of 5 Complete · ${currentMeta.location}`}
              </div>
              <h2
                id="stage-complete-heading"
                className="font-display text-2xl font-bold text-slate-50"
              >
                {currentMeta.name} Cleared
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-400">O₂ Collected</div>
                <div className="font-mono text-base font-semibold text-sky-300 tabular-nums">
                  {summary.o2Delivered}
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-400">Step Score</div>
                <div className="font-mono text-base font-semibold text-amber-300 tabular-nums">
                  +{summary.stageScore.toLocaleString()}
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-400">Health</div>
                <div className="font-mono text-base font-semibold text-emerald-300 tabular-nums">
                  {summary.integrity}%
                </div>
              </div>
            </div>

            {/* 8th-Grade Checkpoint Quiz */}
            <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-sky-300">
                  Quick Science Check (+100 Bonus Score)
                </span>
                {answered && (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isCorrect ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Correct!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reviewed</span>
                      </>
                    )}
                  </span>
                )}
              </div>

              <p className="text-xs font-medium text-slate-100 leading-relaxed">
                {currentMeta.quiz.question}
              </p>

              <div className="space-y-1.5">
                {currentMeta.quiz.options.map((opt, idx) => {
                  const isThisCorrect = idx === currentMeta.quiz.correctIndex;
                  const isThisSelected = idx === selectedIdx;
                  let style =
                    'bg-slate-800/70 hover:bg-slate-800 border-slate-700 text-slate-200';
                  if (answered) {
                    if (isThisCorrect) {
                      style =
                        'bg-emerald-500/15 border-emerald-500/60 text-emerald-200';
                    } else if (isThisSelected) {
                      style = 'bg-red-500/15 border-red-500/60 text-red-200';
                    } else {
                      style = 'bg-slate-900/60 border-slate-800 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-left px-3 py-2 text-xs rounded-lg border transition-colors ${
                        answered ? 'cursor-default' : 'cursor-pointer'
                      } ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {answered && (
                <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                  {currentMeta.quiz.explanation}
                </p>
              )}
            </div>

            {nextIndex === 4 && (
              <div className="text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
                Next up: Switch to controlling Glucose inside the cell as your delivered oxygen arrives!
              </div>
            )}

            <button
              type="button"
              onClick={() => onNextStage(nextIndex)}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer"
            >
              <span>{`Continue to ${nextMeta.name}`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EndRunModalProps {
  variant: 'victory' | 'gameover';
  summary: StageSummaryData;
  highestScore: number;
  totalTime: number;
  onRetryStage: () => void;
  onPlayAgain: () => void;
  onOpenLeaderboard: () => void;
  onOpenPersonalGames: () => void;
  onReturnMenu: () => void;
}

export function EndRunModal({
  variant,
  summary,
  highestScore,
  totalTime,
  onRetryStage,
  onPlayAgain,
  onOpenLeaderboard,
  onOpenPersonalGames,
  onReturnMenu,
}: EndRunModalProps) {
  const isVictory = variant === 'victory';
  const isNewHigh = isVictory && summary.totalScore >= highestScore && summary.totalScore > 0;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-run-heading"
    >
      <div className="w-full max-w-lg bg-[#111A2E] border border-slate-700/90 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div
            className={`p-3 rounded-xl border shrink-0 ${
              isVictory
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                : 'bg-red-500/15 border-red-500/40 text-red-400'
            }`}
          >
            {isVictory ? (
              <Trophy className="w-6 h-6" />
            ) : (
              <AlertOctagon className="w-6 h-6" />
            )}
          </div>
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-400">
              {isVictory
                ? isNewHigh
                  ? 'Mission Complete · New High Score!'
                  : 'Mission Complete'
                : `Game Over · ${summary.stageName}`}
            </div>
            <h2
              id="end-run-heading"
              className="font-display text-2xl font-bold text-slate-50"
            >
              {isVictory
                ? `${summary.totalAtp} ATP Energy Released!`
                : 'Pathway Interrupted'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isVictory
                ? 'Your oxygen traveled from a breath of air through the bronchioles, alveoli, and blood to meet glucose inside the cell and release 38 ATP!'
                : 'Too many airway or cell hazards drained your health. Retry this level or start a fresh breath.'}
            </p>
          </div>
        </div>

        {isVictory && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 text-center">
            <div className="text-[11px] text-slate-400 mb-1">
              8th-Grade Respiration Equation Completed
            </div>
            <div className="font-mono text-xs text-amber-200">{MASTER_EQUATION}</div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">ATP Energy</div>
            <div className="font-mono text-lg font-semibold text-amber-300 tabular-nums">
              {summary.totalAtp} / 38
            </div>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">Total Score</div>
            <div className="font-mono text-lg font-semibold text-slate-100 tabular-nums">
              {summary.totalScore.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">O₂ Delivered</div>
            <div className="font-mono text-lg font-semibold text-sky-300 tabular-nums">
              {summary.o2Delivered}
            </div>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">Total Time</div>
            <div className="font-mono text-lg font-semibold text-emerald-300 tabular-nums">
              {totalTime}s
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            {!isVictory && (
              <button
                type="button"
                onClick={onRetryStage}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retry Level</span>
              </button>
            )}
            <button
              type="button"
              onClick={onPlayAgain}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                isVictory
                  ? 'text-slate-950 bg-amber-400 hover:bg-amber-300'
                  : 'text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="px-4 py-3 text-sm font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Title Menu
            </button>
          </div>

          <div className="flex items-center justify-center gap-4 pt-1 border-t border-slate-800/80 text-xs">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="text-amber-300 hover:text-amber-200 hover:underline underline-offset-4 cursor-pointer"
            >
              View Leaderboard
            </button>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenPersonalGames}
              className="text-sky-300 hover:text-sky-200 hover:underline underline-offset-4 cursor-pointer"
            >
              View Personal Games
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
