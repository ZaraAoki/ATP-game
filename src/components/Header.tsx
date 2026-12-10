import { GameState } from '../types/game';

interface HeaderProps {
  gameState: GameState;
  onOpenLeaderboard: () => void;
  onOpenPersonalGames: () => void;
  onOpenLevelSelect: () => void;
  onOpenBiologyGuide: () => void;
  onOpenSettings: () => void;
  onPrimaryAction: () => void;
  onReturnHome: () => void;
}

export function Header({
  gameState,
  onOpenLeaderboard,
  onOpenPersonalGames,
  onOpenLevelSelect,
  onOpenBiologyGuide,
  onOpenSettings,
  onPrimaryAction,
  onReturnHome,
}: HeaderProps) {
  const primaryLabel =
    gameState === 'TITLE_MENU'
      ? 'Start Game'
      : gameState === 'PLAYING'
      ? 'Pause'
      : gameState === 'PAUSED'
      ? 'Resume'
      : 'Play Again';

  return (
    <header className="w-full border-b border-slate-800/80 bg-[#0A1120]/95 backdrop-blur-sm">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={onReturnHome}
          className="font-display text-lg font-bold tracking-tight text-slate-100 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
        >
          ATP QUEST
        </button>

        {/* Zone 2: 5 single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Leaderboard
          </button>
          <button
            type="button"
            onClick={onOpenPersonalGames}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Personal Games
          </button>
          <button
            type="button"
            onClick={onOpenLevelSelect}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Level Select
          </button>
          <button
            type="button"
            onClick={onOpenBiologyGuide}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Biology Guide
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Settings
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
