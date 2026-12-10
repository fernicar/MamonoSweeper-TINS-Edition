import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Home,
  RotateCcw,
  Share2,
  Skull,
  Trophy,
} from 'lucide-react';
import { MONSTER_BESTIARY, padNumber } from '../game/modes';
import type { GameModeConfig, PlayerState } from '../game/types';

interface ResultModalProps {
  outcome: 'clear' | 'gameover';
  mode: GameModeConfig;
  player: PlayerState;
  elapsedSeconds: number;
  isNewRecord: boolean;
  fatalMonsterLevel: number | null;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  outcome,
  mode,
  player,
  elapsedSeconds,
  isNewRecord,
  fatalMonsterLevel,
  onPlayAgain,
  onReturnTitle,
}) => {
  const [peeking, setPeeking] = useState(false);
  const [copied, setCopied] = useState(false);

  const isWin = outcome === 'clear';
  const fatalInfo = fatalMonsterLevel ? MONSTER_BESTIARY[fatalMonsterLevel - 1] : null;

  const shareText = isWin
    ? `I cleared MAMONO SWEEPER (${mode.name}) in ${padNumber(elapsedSeconds, 4)}s at LV ${padNumber(player.level, 2)} with ${player.ex} EXP!`
    : `Fell to a Lv ${fatalMonsterLevel ?? '?'} monster in MAMONO SWEEPER (${mode.name}) after ${padNumber(elapsedSeconds, 4)}s.`;

  const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  // Compact docked banner when peeking at the revealed dungeon board
  if (peeking) {
    return (
      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2.5 bg-[#151a25]/95 border border-[#3a445e] shadow-xl">
        <span
          className={`font-[family-name:var(--font-pixel)] text-xs ${
            isWin ? 'text-amber-300' : 'text-rose-400'
          }`}
        >
          {isWin ? 'CLEAR!' : 'GAME OVER'}
        </span>
        <button
          type="button"
          onClick={() => setPeeking(false)}
          className="px-2.5 py-1 text-xs font-medium bg-[#232b3e] border border-[#3a445e] text-slate-200 hover:border-amber-400"
        >
          Show Summary
        </button>
        <button
          type="button"
          onClick={onPlayAgain}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-amber-400 text-[#0f1218] hover:bg-amber-300"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Play Again</span>
        </button>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#090b10]/78"
    >
      <div className="w-full max-w-md border-2 border-[#39435c] bg-[#151a25] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div
            className={`w-12 h-12 flex items-center justify-center border ${
              isWin
                ? 'bg-amber-400/15 border-amber-400/60 text-amber-300'
                : 'bg-rose-500/15 border-rose-500/60 text-rose-400'
            }`}
          >
            {isWin ? <Trophy className="w-6 h-6" /> : <Skull className="w-6 h-6" />}
          </div>

          <h2
            className={`mt-4 font-[family-name:var(--font-pixel)] text-xl sm:text-2xl tracking-wide ${
              isWin ? 'text-amber-300' : 'text-rose-400'
            }`}
          >
            {isWin ? 'CONGRATULATIONS' : 'GAME OVER'}
          </h2>

          <p className="mt-2 text-xs sm:text-sm text-slate-300">
            {isWin
              ? mode.type === 'search'
                ? `All ${player.totalMonsters} monsters accurately deduced on ${mode.name}.`
                : `You cleared every monster in the ${mode.name} dungeon.`
              : fatalInfo
                ? `Defeated by Lv ${fatalInfo.level} ${fatalInfo.name} on ${mode.name}.`
                : `Your HP dropped to 0 on ${mode.name}.`}
          </p>

          {isWin && isNewRecord && (
            <div className="mt-2 font-[family-name:var(--font-pixel)] text-xs text-emerald-400">
              NEW BEST TIME!
            </div>
          )}
        </div>

        {/* Summary Stats */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#272f42] py-4 text-center font-[family-name:var(--font-mono)] tabular-nums">
          <div>
            <div className="text-[10px] text-slate-400">TIME</div>
            <div className="mt-0.5 text-base font-bold text-slate-100">
              {padNumber(elapsedSeconds, 4)}s
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">
              {mode.type === 'search' ? 'MONSTERS' : 'SLAIN'}
            </div>
            <div className="mt-0.5 text-base font-bold text-slate-100">
              {mode.type === 'search'
                ? `${player.totalMonsters}`
                : `${player.slainCount}/${player.totalMonsters}`}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">FINAL LV</div>
            <div className="mt-0.5 text-base font-bold text-amber-300">
              LV {padNumber(player.level, 2)}
            </div>
          </div>
        </div>

        {/* Share actions on Victory */}
        {isWin && (
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#1d2434] border border-[#323c54] text-slate-200 hover:border-amber-400/70 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied Result</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Result</span>
                </>
              )}
            </button>
            <a
              href={tweetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#1d2434] border border-[#323c54] text-sky-300 hover:border-sky-400 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Tweet</span>
            </a>
          </div>
        )}

        {/* Primary Navigation Actions */}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-amber-400 text-[#0f1218] hover:bg-amber-300 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPeeking(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#1d2434] border border-[#323c54] text-slate-200 hover:border-slate-400 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect Board</span>
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#1d2434] border border-[#323c54] text-slate-200 hover:border-slate-400 transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Title Screen</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
