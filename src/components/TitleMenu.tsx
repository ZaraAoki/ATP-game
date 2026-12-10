import {
  BookOpen,
  CheckCircle2,
  Edit3,
  Grid,
  HelpCircle,
  History,
  Lock,
  Play,
  RotateCw,
  Settings,
  Trophy,
} from 'lucide-react';
import {
  DIFFICULTIES,
  HERO_IMAGE_PATH,
  MASTER_EQUATION,
  RESPIRATION_STAGES,
} from '../data/respirationStages';
import { DifficultyId, SaveState, StageIndex } from '../types/game';
import { ResilientImage } from './ResilientImage';

interface TitleMenuProps {
  saveState: SaveState;
  difficulty: DifficultyId;
  onSelectDifficulty: (d: DifficultyId) => void;
  onStartGame: () => void;
  onContinueGame: () => void;
  onStartLevel: (stage: StageIndex) => void;
  onEditUsername: () => void;
  onOpenLeaderboard: () => void;
  onOpenPersonalGames: () => void;
  onOpenLevelSelect: () => void;
  onOpenBiologyGuide: (stage?: StageIndex) => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
}

export function TitleMenu({
  saveState,
  difficulty,
  onSelectDifficulty,
  onStartGame,
  onContinueGame,
  onStartLevel,
  onEditUsername,
  onOpenLeaderboard,
  onOpenPersonalGames,
  onOpenLevelSelect,
  onOpenBiologyGuide,
  onOpenHowToPlay,
  onOpenSettings,
}: TitleMenuProps) {
  const activeDiff = DIFFICULTIES[difficulty];
  const hasContinue = saveState.currentProgress !== null;
  const quizAnsweredCount = Object.keys(saveState.quizResults).length;
  const quizCorrectCount = Object.values(saveState.quizResults).filter(
    (q) => q?.correct
  ).length;

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* Hero Split Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-[#111A2E] border border-slate-800/90 rounded-2xl p-6 sm:p-8">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-sky-300">
              <span>ATP QUEST</span>
              <span aria-hidden="true">·</span>
              <span>8th-Grade Life Science</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onEditUsername}
                className="inline-flex items-center gap-1 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <span>
                  {saveState.username ? `Player: ${saveState.username}` : 'Set Username'}
                </span>
                <Edit3 className="w-3 h-3 text-slate-400" />
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-300">
                High Score: {saveState.highestScore.toLocaleString()}
              </span>
              {quizAnsweredCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-emerald-300">
                    Quiz: {quizCorrectCount}/{quizAnsweredCount}
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.7rem] font-bold tracking-tight text-slate-50 leading-[1.12]">
              Follow Oxygen From One Breath to Cellular Energy
            </h1>

            <p className="text-slate-300 text-base leading-relaxed max-w-xl">
              Pull a breath into the lungs, steer oxygen through the bronchi, bronchioles,
              alveoli, and bloodstream, then play as glucose inside the cell where they meet
              to release carbon dioxide, water, and 38 ATP energy.
            </p>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-2.5 font-mono text-xs text-amber-200">
              {MASTER_EQUATION}
            </div>

            {/* Difficulty Selector */}
            <div className="pt-1 space-y-2">
              <div className="text-xs font-medium text-slate-400">
                Select Activity Pace
              </div>
              <div
                className="grid grid-cols-3 gap-1.5 p-1 bg-slate-900/90 border border-slate-800 rounded-xl"
                role="radiogroup"
                aria-label="Difficulty"
              >
                {(['guided', 'standard', 'sprint'] as DifficultyId[]).map((id) => {
                  const cfg = DIFFICULTIES[id];
                  const selected = difficulty === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectDifficulty(id)}
                      className={`px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap truncate ${
                        selected
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {activeDiff.summary}
              </p>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="pt-6 mt-6 border-t border-slate-800/80 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartGame}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Game</span>
              </button>

              {hasContinue && saveState.currentProgress && (
                <button
                  type="button"
                  onClick={onContinueGame}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-emerald-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>
                    {`Continue (Level ${saveState.currentProgress.stageIndex + 1})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenLevelSelect}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Grid className="w-4 h-4 text-amber-300" />
                <span>Level Select</span>
              </button>
            </div>

            {/* Quick Access Links: Leaderboard, Personal Games, How to Play, & Mobile Menu */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-200 bg-slate-900/90 hover:bg-slate-800 rounded-lg border border-slate-700/80 transition-colors cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>Leaderboard</span>
              </button>
              <button
                type="button"
                onClick={onOpenPersonalGames}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-200 bg-slate-900/90 hover:bg-slate-800 rounded-lg border border-slate-700/80 transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-sky-300" />
                <span>Personal Games</span>
              </button>
              <button
                type="button"
                onClick={onOpenHowToPlay}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 rounded-lg border border-slate-700/70 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>How to Play</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenBiologyGuide(0)}
                className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 rounded-lg border border-slate-700/70 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                <span>Biology Guide</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 rounded-lg border border-slate-700/70 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Hero Visual */}
        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-800/90 bg-[#111A2E] min-h-[300px]">
          <ResilientImage
            src={HERO_IMAGE_PATH}
            alt="Glucose and oxygen meeting inside a living body cell and mitochondrion"
            className="w-full h-full object-cover"
            fallbackLabel="ATP QUEST — Oxygen and Glucose Cellular Respiration"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090F1D]/95 via-[#090F1D]/70 to-transparent p-6 pt-16">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-200">
              <span>Levels 1–4: Guide Oxygen (O₂)</span>
              <span aria-hidden="true">·</span>
              <span>Level 5: Play as Glucose Meeting O₂</span>
              <span aria-hidden="true">·</span>
              <span>Keyboard, Mouse, &amp; Touch Ready</span>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Level Interactive Journey Strip */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-slate-100">
            5-Level Mission Path
          </h2>
          <button
            type="button"
            onClick={onOpenLevelSelect}
            className="text-xs font-medium text-sky-300 hover:text-sky-200 hover:underline underline-offset-4 cursor-pointer"
          >
            Open Full Level Select
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {RESPIRATION_STAGES.map((stage) => {
            const unlocked = saveState.unlockedStages.includes(stage.index);
            const completed = saveState.completedStages.includes(stage.index);
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() =>
                  unlocked ? onStartLevel(stage.index) : onOpenBiologyGuide(stage.index)
                }
                className={`group text-left bg-[#111A2E] border rounded-2xl p-4 transition-colors cursor-pointer flex flex-col gap-3 ${
                  unlocked
                    ? 'hover:bg-[#16213A] border-slate-800/90 hover:border-slate-700'
                    : 'border-slate-800/60 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-800/80">
                  <ResilientImage
                    src={stage.imagePath}
                    alt={stage.name}
                    className={`w-full h-full object-cover transition-transform duration-200 ${
                      unlocked ? 'group-hover:scale-[1.03]' : 'grayscale-[40%]'
                    }`}
                    fallbackLabel={stage.name}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400 flex items-center justify-between gap-1.5">
                    <span
                      className={
                        stage.playerRole === 'glucose' ? 'text-emerald-300' : 'text-sky-300'
                      }
                    >
                      {stage.playerRole === 'glucose' ? 'Play as Glucose' : 'Guide O₂'}
                    </span>
                    {completed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Done</span>
                      </span>
                    ) : !unlocked ? (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Lock className="w-3 h-3" />
                        <span>Locked</span>
                      </span>
                    ) : (
                      <span className="text-amber-300">Play</span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-100 group-hover:text-amber-300 transition-colors">
                    {`0${stage.index + 1}. ${stage.name}`}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {stage.scienceSummary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
