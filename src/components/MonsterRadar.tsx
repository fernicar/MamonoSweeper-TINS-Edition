import React, { useMemo, useState } from 'react';
import { Flag, Sword } from 'lucide-react';
import {
  MONSTER_BESTIARY,
  calculateCombat,
  padNumber,
} from '../game/modes';
import { getMonsterSpriteUrl } from '../game/sprites';
import type { GameModeConfig, PlayerState } from '../game/types';
import type { HoveredCellInfo } from './GameCanvas';

interface MonsterRadarProps {
  mode: GameModeConfig;
  player: PlayerState;
  remainingCounts: number[];
  activeTool: 'open' | 'mark';
  activeMarkValue: number;
  hoveredInfo: HoveredCellInfo | null;
  onSelectOpenTool: () => void;
  onSelectMarkLevel: (lv: number) => void;
}

export const MonsterRadar: React.FC<MonsterRadarProps> = ({
  mode,
  player,
  remainingCounts,
  activeTool,
  activeMarkValue,
  hoveredInfo,
  onSelectOpenTool,
  onSelectMarkLevel,
}) => {
  const [hoveredRadarLv, setHoveredRadarLv] = useState<number | null>(null);
  const maxLv = mode.monsters.length;

  const spriteUrls = useMemo(() => {
    const normal: Record<number, string> = {};
    const silhouette: Record<number, string> = {};
    for (let lv = 1; lv <= 9; lv++) {
      normal[lv] = getMonsterSpriteUrl(lv, 'normal');
      silhouette[lv] = getMonsterSpriteUrl(lv, 'silhouette');
    }
    return { normal, silhouette };
  }, []);

  // Build contextual status line (either hovered radar monster combat preview OR hovered board tile info)
  const renderInspectorLine = () => {
    if (hoveredRadarLv !== null) {
      const info = MONSTER_BESTIARY[hoveredRadarLv - 1];
      const combat = calculateCombat(hoveredRadarLv, player.level, player.life);
      if (mode.type === 'search') {
        return (
          <span className="text-slate-300">
            <strong className="text-amber-300">Lv{info.level} {info.name}</strong> · Click to stamp Mark {info.level}
          </span>
        );
      }
      return (
        <span className="text-slate-300">
          <strong className="text-slate-100">Lv{info.level} {info.name}</strong> · +{info.exp} EX ·{' '}
          {combat.risk === 'safe' && (
            <strong className="text-emerald-400">Safe (1-hit, 0 DMG)</strong>
          )}
          {combat.risk === 'damage' && (
            <strong className="text-amber-300">
              Survivable (-{combat.damageTaken} HP, {combat.hitsToKill} hits)
            </strong>
          )}
          {combat.risk === 'lethal' && (
            <strong className="text-rose-400">Lethal at Lv{player.level}</strong>
          )}
        </span>
      );
    }

    if (hoveredInfo) {
      const { cell, slainSum, markedSum, remaining } = hoveredInfo;
      if (cell.open && cell.num > 0 && remaining !== undefined) {
        const accounted = (slainSum ?? 0) + (markedSum ?? 0);
        return (
          <span className="text-slate-300 font-mono tabular-nums">
            Clue <strong className="text-amber-300">{cell.num}</strong>
            {' · '}Accounted <strong className="text-slate-100">{accounted}</strong>
            {' · '}Remaining{' '}
            <strong
              className={
                remaining === 0
                  ? 'text-emerald-400'
                  : remaining < 0
                    ? 'text-rose-400'
                    : 'text-sky-300'
              }
            >
              {remaining}
            </strong>
            {remaining === 0 && ' · Click to chord'}
          </span>
        );
      }
      if (!cell.open && cell.mark > 0) {
        if (mode.type === 'search') {
          return (
            <span className="text-slate-300">
              Marked <strong className="text-sky-300">Lv {cell.mark}</strong> · Press 0 or right-click to change
            </span>
          );
        }
        const combat = calculateCombat(cell.mark, player.level, player.life);
        return (
          <span className="text-slate-300">
            Marked <strong className="text-amber-300">Lv {cell.mark}</strong> ·{' '}
            {combat.risk === 'safe' ? (
              <strong className="text-emerald-400">Safe to attack (0 DMG)</strong>
            ) : combat.risk === 'damage' ? (
              <strong className="text-amber-300">Attack costs -{combat.damageTaken} HP</strong>
            ) : (
              <strong className="text-rose-400">Attack is lethal at Lv{player.level}</strong>
            )}
          </span>
        );
      }
      if (!cell.open) {
        return (
          <span className="text-slate-400">
            {activeTool === 'mark'
              ? `Click to stamp Mark ${activeMarkValue} · Keys 0–${maxLv} quick-mark`
              : `Left-click to open/attack · Right-click or keys 0–${maxLv} to mark`}
          </span>
        );
      }
    }

    return (
      <span className="text-slate-400">
        {mode.type === 'search'
          ? 'Mark every monster with its exact level to clear the floor.'
          : 'Click any monster below to switch to its Mark brush, or right-click tiles.'}
      </span>
    );
  };

  return (
    <footer className="w-full bg-[#141822] border-t border-[#2a3145] shrink-0">
      {/* Slim Live Helper & Tool Switch Strip */}
      <div className="px-3 sm:px-4 py-1.5 border-b border-[#202636] flex items-center justify-between gap-3 text-[11px] sm:text-xs">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onSelectOpenTool}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap ${
              activeTool === 'open'
                ? 'bg-amber-400 border-amber-300 text-[#0f1218] font-semibold'
                : 'bg-[#1c2231] border-[#313a52] text-slate-300 hover:text-slate-100'
            }`}
          >
            <Sword className="w-3 h-3" />
            <span>{mode.type === 'search' ? 'Explore' : 'Attack / Open'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMarkLevel(activeMarkValue)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap ${
              activeTool === 'mark'
                ? 'bg-sky-400 border-sky-300 text-[#0f1218] font-semibold'
                : 'bg-[#1c2231] border-[#313a52] text-slate-300 hover:text-slate-100'
            }`}
          >
            <Flag className="w-3 h-3" />
            <span>Mark Lv{activeMarkValue}</span>
          </button>
        </div>

        <div className="truncate text-right min-w-0">{renderInspectorLine()}</div>
      </div>

      {/* Bottom Monster Radar Strip */}
      <div className="px-2 sm:px-4 py-2 overflow-x-auto">
        <div className="flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 min-w-max mx-auto">
          {Array.from({ length: maxLv }, (_, idx) => {
            const lv = idx + 1;
            const remaining = remainingCounts[idx] ?? 0;
            const isDefeatable = mode.type === 'search' || player.level >= lv;
            const isCleared = remaining === 0;
            const isOvermarked = remaining < 0;
            const isSelectedMark = activeTool === 'mark' && activeMarkValue === lv;

            return (
              <button
                key={lv}
                type="button"
                onClick={() => {
                  if (isSelectedMark) {
                    onSelectOpenTool();
                  } else {
                    onSelectMarkLevel(lv);
                  }
                }}
                onMouseEnter={() => setHoveredRadarLv(lv)}
                onMouseLeave={() => setHoveredRadarLv(null)}
                className={`flex items-center gap-2 px-2.5 py-1.5 border transition-colors shrink-0 ${
                  isSelectedMark
                    ? 'bg-[#1f2c42] border-sky-400 text-sky-200'
                    : isCleared
                      ? 'bg-[#12161f] border-[#202636] opacity-45 hover:opacity-80'
                      : isDefeatable
                        ? 'bg-[#1a202e] border-[#313b52] hover:border-amber-400/70'
                        : 'bg-[#141822] border-[#242b3c] hover:border-slate-500'
                }`}
              >
                <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
                  <img
                    src={isDefeatable ? spriteUrls.normal[lv] : spriteUrls.silhouette[lv]}
                    alt={isDefeatable ? MONSTER_BESTIARY[lv - 1].name : `Hidden Lv${lv} Monster`}
                    className="w-7 h-7 pixelated"
                  />
                  {!isDefeatable && (
                    <span className="absolute inset-0 flex items-center justify-center font-[family-name:var(--font-pixel)] text-[10px] text-slate-400">
                      ?
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-start leading-tight font-[family-name:var(--font-mono)] tabular-nums">
                  <span
                    className={`text-[10px] font-bold ${
                      isDefeatable ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    LV{lv}
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      isOvermarked
                        ? 'text-rose-400'
                        : isCleared
                          ? 'text-emerald-400'
                          : 'text-slate-100'
                    }`}
                  >
                    {isOvermarked ? `${remaining}` : `×${padNumber(remaining, 2)}`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </footer>
  );
};
