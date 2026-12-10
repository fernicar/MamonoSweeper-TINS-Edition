import React from 'react';
import {
  ArrowLeft,
  HelpCircle,
  Maximize2,
  Music,
  RotateCcw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getNextExpRequired, padNumber } from '../game/modes';
import type { GameModeConfig, PlayerState, SaveData } from '../game/types';

interface GameHudProps {
  mode: GameModeConfig;
  player: PlayerState;
  elapsedSeconds: number;
  saveData: SaveData;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenHelp: () => void;
  onToggleSound: () => void;
  onToggleBgm: () => void;
  onZoom: (action: 'in' | 'out' | 'fit') => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  mode,
  player,
  elapsedSeconds,
  saveData,
  onRestart,
  onReturnTitle,
  onOpenHelp,
  onToggleSound,
  onToggleBgm,
  onZoom,
}) => {
  const nextExp = getNextExpRequired(player.level, player.expArray);
  const hpRatio = player.maxLife > 0 ? Math.max(0, player.life / player.maxLife) : 0;
  const isHpCritical = player.life <= Math.max(2, Math.floor(player.maxLife * 0.3));

  return (
    <header className="w-full bg-[#141822] border-b border-[#2a3145] shrink-0">
      <div className="px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Left: Back & Mode Name */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onReturnTitle}
            title="Return to Title Screen"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#1d2332] border border-[#313a52] text-slate-200 hover:border-amber-400/70 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Title</span>
          </button>

          <div className="flex flex-col leading-none">
            <span className="font-[family-name:var(--font-pixel)] text-xs sm:text-sm text-amber-400 whitespace-nowrap">
              {mode.shortName}
            </span>
            <span className="text-[10px] font-mono text-slate-400 tabular-nums mt-0.5">
              {mode.cols}×{mode.rows} · {mode.type === 'search' ? 'Search' : 'Battle'}
            </span>
          </div>
        </div>

        {/* Center: Authentic Spec Status Strip (HP, LV, EX, NE, T) */}
        <div className="flex items-center gap-3 sm:gap-5 font-[family-name:var(--font-mono)] tabular-nums text-xs sm:text-sm">
          {/* HP */}
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] font-bold text-rose-400">HP</span>
              <span
                className={`font-bold ${
                  player.life === 0
                    ? 'text-rose-500'
                    : isHpCritical
                      ? 'text-rose-300'
                      : 'text-slate-100'
                }`}
              >
                {padNumber(player.life, 2)}
              </span>
              <span className="text-[10px] text-slate-500">/{padNumber(player.maxLife, 2)}</span>
            </div>
            <div className="w-16 sm:w-20 h-1 bg-[#23293a] overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  isHpCritical ? 'bg-rose-500' : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.round(hpRatio * 100)}%` }}
              />
            </div>
          </div>

          {/* LV */}
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-bold text-amber-400">LV</span>
            <span className="font-bold text-amber-200">{padNumber(player.level, 2)}</span>
          </div>

          {/* EX */}
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-bold text-sky-400">EX</span>
            <span className="font-bold text-slate-100">{padNumber(player.ex, 4)}</span>
          </div>

          {/* NE */}
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-bold text-slate-400">NE</span>
            <span className="font-bold text-slate-300">
              {nextExp !== null ? padNumber(nextExp, 4) : '----'}
            </span>
          </div>

          {/* T */}
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-bold text-slate-400">T</span>
            <span className="font-bold text-slate-100">{padNumber(elapsedSeconds, 4)}</span>
          </div>
        </div>

        {/* Right: Board & Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center border border-[#2c3449] bg-[#191f2c]">
            <button
              type="button"
              onClick={() => onZoom('out')}
              title="Zoom Out"
              aria-label="Zoom Out"
              className="p-1.5 text-slate-300 hover:text-amber-300 hover:bg-[#232a3c] transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onZoom('fit')}
              title="Fit Board to Screen"
              aria-label="Fit Board to Screen"
              className="p-1.5 text-slate-300 hover:text-amber-300 hover:bg-[#232a3c] border-x border-[#2c3449] transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onZoom('in')}
              title="Zoom In"
              aria-label="Zoom In"
              className="p-1.5 text-slate-300 hover:text-amber-300 hover:bg-[#232a3c] transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onRestart}
            title="Restart Floor"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#1d2332] border border-[#313a52] text-slate-200 hover:border-amber-400/70 hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={onToggleBgm}
            disabled={!saveData.soundEnabled}
            title={saveData.bgmEnabled ? 'Mute Music' : 'Enable Music'}
            aria-label={saveData.bgmEnabled ? 'Mute Music' : 'Enable Music'}
            className={`p-1.5 border transition-colors ${
              saveData.soundEnabled && saveData.bgmEnabled
                ? 'bg-[#1d2332] border-[#313a52] text-amber-300 hover:border-amber-400/70'
                : 'bg-[#151923] border-[#252c3d] text-slate-500'
            } disabled:opacity-40`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={saveData.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
            aria-label={saveData.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
            className={`p-1.5 border transition-colors ${
              saveData.soundEnabled
                ? 'bg-[#1d2332] border-[#313a52] text-emerald-400 hover:border-amber-400/70'
                : 'bg-[#151923] border-[#252c3d] text-rose-400'
            }`}
          >
            {saveData.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            title="How to Play"
            aria-label="How to Play"
            className="p-1.5 bg-[#1d2332] border border-[#313a52] text-slate-300 hover:border-amber-400/70 hover:text-amber-300 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
