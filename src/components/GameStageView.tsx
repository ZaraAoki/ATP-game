import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Circle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Wind,
  Zap,
} from 'lucide-react';
import { MASTER_EQUATION, RESPIRATION_STAGES } from '../data/respirationStages';
import { RespirationGameEngine, WORLD_H, WORLD_W } from '../engine/gameEngine';
import { GameState, HudSnapshot, TouchControlMode } from '../types/game';

interface GameStageViewProps {
  engine: RespirationGameEngine;
  gameState: GameState;
  hud: HudSnapshot;
  touchControlMode: TouchControlMode;
  onPauseToggle: () => void;
  onRestartStage: () => void;
  onReturnMenu: () => void;
}

export function GameStageView({
  engine,
  gameState,
  hud,
  touchControlMode,
  onPauseToggle,
  onRestartStage,
  onReturnMenu,
}: GameStageViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

  const stageMeta = RESPIRATION_STAGES[hud.stageIndex];

  useEffect(() => {
    const checkCoarse = () => {
      const coarse =
        window.matchMedia?.('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0;
      setIsCoarsePointer(Boolean(coarse));
    };
    checkCoarse();
    window.addEventListener('resize', checkCoarse);
    return () => window.removeEventListener('resize', checkCoarse);
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Animation loop with HiDPI resize support
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncCanvasResolution = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = WORLD_W * dpr;
      canvas.height = WORLD_H * dpr;
      return dpr;
    };

    let dpr = syncCanvasResolution();
    const onResize = () => {
      dpr = syncCanvasResolution();
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (gameState === 'PLAYING') {
        engine.update(dt);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engine.render(ctx);

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [engine, gameState]);

  // Keyboard bindings & scroll lock while actively playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          e.code
        )
      ) {
        if (gameState === 'PLAYING') {
          e.preventDefault();
        }
      }
      if (
        (e.code === 'KeyP' || e.code === 'Escape') &&
        (gameState === 'PLAYING' || gameState === 'PAUSED')
      ) {
        e.preventDefault();
        onPauseToggle();
        return;
      }
      if (gameState === 'PLAYING') {
        engine.setKey(e.code, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKey(e.code, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [engine, gameState, onPauseToggle]);

  const toggleFullscreen = async () => {
    const el = stageContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Safari / iframe environments may disallow fullscreen gracefully
    }
  };

  const toLogicalCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: WORLD_W / 2, y: WORLD_H / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H,
    };
  };

  const showTouchPad =
    touchControlMode === 'on' || (touchControlMode === 'auto' && isCoarsePointer);

  const integrityStatus =
    hud.integrity >= 60
      ? 'STABLE'
      : hud.integrity >= 30
      ? 'STRAINED'
      : 'CRITICAL';

  const isInhaleStage = hud.stageIndex === 0;
  const actionReady = isInhaleStage || hud.actionCooldownRatio <= 0.01;

  const bindDirButton = (keyCode: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      if (gameState === 'PLAYING') engine.setKey(keyCode, true);
    },
    onPointerUp: () => engine.setKey(keyCode, false),
    onPointerLeave: () => engine.setKey(keyCode, false),
    onPointerCancel: () => engine.setKey(keyCode, false),
  });

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 py-4 overscroll-none">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Dominant Interactive Game Viewport */}
        <section
          ref={stageContainerRef}
          className={`lg:col-span-8 flex flex-col gap-3 ${
            isFullscreen ? 'bg-[#0A1120] p-4 justify-center min-h-screen' : ''
          }`}
        >
          {/* Top HUD Bar */}
          <div className="bg-[#111A2E] border border-slate-800/90 rounded-2xl px-4 py-3 grid grid-cols-2 sm:grid-cols-6 gap-3 items-center">
            {/* ATP */}
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>ATP Energy</span>
              </div>
              <div className="font-mono text-lg font-semibold text-amber-300 tabular-nums">
                {hud.atpCount} <span className="text-xs text-slate-500">/ 38</span>
              </div>
            </div>

            {/* O2 Delivered */}
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Wind className="w-3.5 h-3.5 text-sky-400" />
                <span>O₂ Collected</span>
              </div>
              <div className="font-mono text-lg font-semibold text-sky-300 tabular-nums">
                {hud.o2Delivered}
              </div>
            </div>

            {/* Integrity */}
            <div className="space-y-1 col-span-2 sm:col-span-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Health</span>
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    hud.integrity < 35 ? 'text-red-400' : 'text-emerald-300'
                  }`}
                >
                  {hud.integrity}% · {integrityStatus}
                </span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.integrity < 35 ? 'bg-red-500' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${hud.integrity}%` }}
                />
              </div>
            </div>

            {/* Score */}
            <div className="space-y-0.5">
              <div className="text-xs text-slate-400">Score</div>
              <div className="font-mono text-lg font-semibold text-slate-100 tabular-nums flex items-baseline gap-1.5">
                <span>{hud.score.toLocaleString()}</span>
                {hud.combo > 1 && (
                  <span className="text-xs text-amber-300">×{hud.combo}</span>
                )}
              </div>
            </div>

            {/* Stage Action & Fullscreen */}
            <div className="flex items-center justify-end gap-2">
              {isInhaleStage ? (
                <button
                  type="button"
                  onPointerDown={() => engine.setInhaleHeld(true)}
                  onPointerUp={() => engine.setInhaleHeld(false)}
                  onPointerLeave={() => engine.setInhaleHeld(false)}
                  onPointerCancel={() => engine.setInhaleHeld(false)}
                  disabled={gameState !== 'PLAYING'}
                  className="px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 transition-colors whitespace-nowrap cursor-pointer select-none"
                >
                  Inhale
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => engine.triggerStageAction()}
                  disabled={!actionReady || gameState !== 'PLAYING'}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    actionReady
                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {actionReady
                    ? hud.stageIndex === 3
                      ? 'Boost'
                      : 'Dash'
                    : 'Wait…'}
                </button>
              )}

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="p-2 text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded-lg border border-slate-700/80 transition-colors cursor-pointer shrink-0"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Aspect-Ratio Preserving Interactive Canvas */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-800/90 bg-[#08101E] flex items-center justify-center">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                if (gameState !== 'PLAYING') return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const pt = toLogicalCoords(e.clientX, e.clientY);
                engine.setPointer(true, pt.x, pt.y);
              }}
              onPointerMove={(e) => {
                if (gameState !== 'PLAYING') return;
                if (e.buttons > 0 || e.pointerType === 'touch') {
                  const pt = toLogicalCoords(e.clientX, e.clientY);
                  engine.setPointer(true, pt.x, pt.y);
                }
              }}
              onPointerUp={() => engine.setPointer(false)}
              onPointerCancel={() => engine.setPointer(false)}
              className="w-full max-w-full aspect-[16/10] max-h-[68vh] object-contain block touch-none cursor-crosshair select-none"
            />

            {/* Pause Menu Overlay */}
            {gameState === 'PAUSED' && (
              <div className="absolute inset-0 bg-[#08101E]/85 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="w-full max-w-sm bg-[#111A2E] border border-slate-700/80 rounded-2xl p-6 space-y-5 text-center">
                  <div className="space-y-1">
                    <h2 className="font-display text-2xl font-bold text-slate-100">
                      Game Paused
                    </h2>
                    <p className="text-sm text-slate-400">
                      {`Level ${hud.stageIndex + 1} · ${stageMeta.name}`}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={onPauseToggle}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Resume</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRestartStage}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Restart This Level</span>
                    </button>
                    <button
                      type="button"
                      onClick={onReturnMenu}
                      className="w-full px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      Save &amp; Return to Menu
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* On-Screen Touch D-Pad (Auto on mobile/tablet or toggled in Settings) */}
          {showTouchPad && (
            <div className="bg-[#111A2E] border border-slate-800/90 rounded-2xl p-3 flex items-center justify-between gap-4 select-none">
              <div className="grid grid-cols-3 gap-1.5 w-36">
                <div />
                <button
                  type="button"
                  aria-label="Move Up"
                  {...bindDirButton('ArrowUp')}
                  className="h-11 bg-slate-800 active:bg-sky-500 active:text-slate-950 rounded-lg flex items-center justify-center text-slate-200 cursor-pointer touch-none"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
                <div />
                <button
                  type="button"
                  aria-label="Move Left"
                  {...bindDirButton('ArrowLeft')}
                  className="h-11 bg-slate-800 active:bg-sky-500 active:text-slate-950 rounded-lg flex items-center justify-center text-slate-200 cursor-pointer touch-none"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Move Down"
                  {...bindDirButton('ArrowDown')}
                  className="h-11 bg-slate-800 active:bg-sky-500 active:text-slate-950 rounded-lg flex items-center justify-center text-slate-200 cursor-pointer touch-none"
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Move Right"
                  {...bindDirButton('ArrowRight')}
                  className="h-11 bg-slate-800 active:bg-sky-500 active:text-slate-950 rounded-lg flex items-center justify-center text-slate-200 cursor-pointer touch-none"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col items-end gap-2">
                <span className="text-[11px] text-slate-400">
                  Touch D-Pad or drag directly on screen
                </span>
                {isInhaleStage ? (
                  <button
                    type="button"
                    onPointerDown={() => engine.setInhaleHeld(true)}
                    onPointerUp={() => engine.setInhaleHeld(false)}
                    onPointerLeave={() => engine.setInhaleHeld(false)}
                    onPointerCancel={() => engine.setInhaleHeld(false)}
                    className="h-12 px-5 bg-emerald-400 active:bg-emerald-300 text-slate-950 font-semibold text-sm rounded-xl cursor-pointer touch-none"
                  >
                    Hold to Inhale
                  </button>
                ) : (
                  <button
                    type="button"
                    onPointerDown={() => engine.triggerStageAction()}
                    disabled={!actionReady}
                    className={`h-12 px-5 font-semibold text-sm rounded-xl cursor-pointer touch-none ${
                      actionReady
                        ? 'bg-amber-400 active:bg-amber-300 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {hud.stageIndex === 3 ? 'Heartbeat Surge' : 'Air Dash'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Live Guidance Strip */}
          <div className="bg-[#111A2E] border border-slate-800/90 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-200">
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{hud.statusNote}</span>
            </div>
            <div className="flex items-center gap-3 text-slate-400 shrink-0">
              <span>Steer: WASD / Arrows / Drag</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onPauseToggle}
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause (P)</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right Concept & Objective Deck */}
        {!isFullscreen && (
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <div className="bg-[#111A2E] border border-slate-800/90 rounded-2xl p-5 space-y-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
                  <span>{`Level ${hud.stageIndex + 1} of 5`}</span>
                  <span aria-hidden="true">·</span>
                  <span>{stageMeta.location}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-slate-50">
                  {stageMeta.name}
                </h2>
                <p className="text-xs text-emerald-300 font-medium">
                  {`Controlling: ${stageMeta.controllingLabel}`}
                </p>
                <p className="text-xs text-slate-400">
                  {stageMeta.cellConnectionNote}
                </p>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">
                  What Is Happening Right Now
                </div>
                <div className="font-mono text-xs text-amber-200 leading-relaxed">
                  {stageMeta.equationStep}
                </div>
              </div>

              {/* Active Objectives */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">
                  Level Goals
                </div>
                <div className="space-y-2">
                  {hud.objectives.map((obj) => (
                    <div
                      key={obj.id}
                      className="flex items-center justify-between gap-3 text-xs bg-slate-900/60 border border-slate-800/80 rounded-lg px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {obj.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <span
                          className={`truncate ${
                            obj.completed ? 'text-emerald-200' : 'text-slate-200'
                          }`}
                        >
                          {obj.label}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-300 shrink-0">
                        {obj.current} / {obj.target}
                        {obj.id === 'inhale' ? '%' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 8th-Grade Respiration Totals */}
            <div className="bg-[#111A2E] border border-slate-800/90 rounded-2xl p-5 space-y-3">
              <div className="text-xs font-semibold text-slate-300">
                Respiration Equation Progress
              </div>
              <div className="font-mono text-[11px] text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2">
                {MASTER_EQUATION}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-2.5">
                  <div className="text-[11px] text-slate-400">CO₂ Out</div>
                  <div className="font-mono text-base font-semibold text-slate-200 tabular-nums">
                    {hud.co2Cleared}
                  </div>
                </div>
                <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-2.5">
                  <div className="text-[11px] text-slate-400">H₂O Made</div>
                  <div className="font-mono text-base font-semibold text-sky-300 tabular-nums">
                    {hud.h2oMade}
                  </div>
                </div>
                <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-2.5">
                  <div className="text-[11px] text-slate-400">ATP Energy</div>
                  <div className="font-mono text-base font-semibold text-amber-300 tabular-nums">
                    {hud.atpCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Science Note */}
            <div className="bg-[#111A2E] border border-slate-800/90 rounded-2xl p-5 space-y-2.5">
              <div className="text-xs font-semibold text-slate-300">
                Science Note
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {stageMeta.scienceSummary}
              </p>
              <p className="text-[11px] text-sky-300 leading-relaxed pt-1 border-t border-slate-800/80">
                {stageMeta.miniGameHint}
              </p>
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
