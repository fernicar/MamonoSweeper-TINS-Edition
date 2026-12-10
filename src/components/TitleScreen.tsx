import React, { useMemo } from 'react';
import { Music, Play, Trophy, Volume2, VolumeX } from 'lucide-react';
import {
  GAME_MODES,
  MONSTER_BESTIARY,
  getTotalMonsters,
  padNumber,
} from '../game/modes';
import { getHeroSpriteUrl, getMonsterSpriteUrl } from '../game/sprites';
import type { ModeId, SaveData } from '../game/types';

interface TitleScreenProps {
  saveData: SaveData;
  onSelectMode: (modeId: ModeId) => void;
  onToggleSound: () => void;
  onToggleBgm: () => void;
}

const FEATURED_MONSTERS = [1, 3, 5, 7, 9];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveData,
  onSelectMode,
  onToggleSound,
  onToggleBgm,
}) => {
  const heroUrl = useMemo(() => getHeroSpriteUrl(), []);
  const monsterUrls = useMemo(() => {
    const map: Record<number, string> = {};
    for (let lv = 1; lv <= 9; lv++) {
      map[lv] = getMonsterSpriteUrl(lv, 'normal');
    }
    return map;
  }, []);

  return (
    <div className="min-h-screen w-full bg-[#0f1218] text-[#eef0f5] flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-[#252c3d] bg-[#141822]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={heroUrl}
              alt="Hero Knight"
              className="w-7 h-7 pixelated shrink-0"
            />
            <span className="font-[family-name:var(--font-pixel)] text-sm sm:text-base tracking-wide text-amber-400 whitespace-nowrap shrink-0">
              MAMONO SWEEPER
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleBgm}
              disabled={!saveData.soundEnabled}
              title={saveData.bgmEnabled ? 'Mute Music' : 'Enable Music'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                saveData.soundEnabled && saveData.bgmEnabled
                  ? 'bg-[#1f2536] border-[#3a435c] text-amber-300 hover:border-amber-400/60'
                  : 'bg-[#161a24] border-[#252c3d] text-slate-500 hover:text-slate-300'
              } disabled:opacity-40`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>Music {saveData.soundEnabled && saveData.bgmEnabled ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={saveData.soundEnabled ? 'Mute All Audio' : 'Enable Audio'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                saveData.soundEnabled
                  ? 'bg-[#1f2536] border-[#3a435c] text-slate-100 hover:border-amber-400/60'
                  : 'bg-[#161a24] border-[#252c3d] text-slate-500 hover:text-slate-300'
              }`}
            >
              {saveData.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span>Sound {saveData.soundEnabled ? 'On' : 'Off'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col gap-8">
        {/* Hero Pixel Title Banner */}
        <section className="border border-[#2b3347] bg-[#151a25] p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="text-center lg:text-left">
              <h1 className="font-[family-name:var(--font-pixel)] text-3xl sm:text-5xl leading-tight tracking-wide text-amber-400 [text-shadow:0_3px_0_#1e1404]">
                MAMONO
                <span className="block text-[#eef0f5] [text-shadow:0_3px_0_#090b10]">
                  SWEEPER
                </span>
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                A logic puzzle RPG where clues reveal the{' '}
                <strong className="text-amber-300 font-semibold">sum of adjacent monster levels</strong>.
                Hunt weaker monsters first, earn EXP to level up, and clear the dungeon floor.
              </p>
            </div>

            {/* Decorative Pixel Parade on Carved Stone Blocks */}
            <div className="flex items-end gap-2 sm:gap-3 pt-2">
              {FEATURED_MONSTERS.map((lv, idx) => (
                <div
                  key={lv}
                  className="flex flex-col items-center gap-1.5"
                >
                  <img
                    src={monsterUrls[lv]}
                    alt={`Lv ${lv} ${MONSTER_BESTIARY[lv - 1].name}`}
                    style={{ animationDelay: `${idx * 180}ms` }}
                    className="w-10 h-10 sm:w-12 sm:h-12 pixelated animate-pixel-bob"
                  />
                  <div className="w-11 sm:w-13 h-6 bg-[#2a3142] border-t-2 border-l-2 border-[#434e69] border-r-2 border-b-2 border-r-[#151923] border-b-[#151923] flex items-center justify-center">
                    <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold text-slate-300 tabular-nums">
                      L{lv}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Two-Column Mode List & Dungeon Guide */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Mode Selection */}
          <section className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-[family-name:var(--font-pixel)] text-base sm:text-lg text-slate-100">
                Select Dungeon
              </h2>
              <span className="text-xs text-slate-400">
                7 Modes · Local Best Times Saved
              </span>
            </div>

            <div className="flex flex-col divide-y divide-[#252c3d] border border-[#2b3347] bg-[#151a25]">
              {GAME_MODES.map((mode) => {
                const total = getTotalMonsters(mode);
                const maxLv = mode.monsters.length;
                const best = saveData.bestTimes[mode.id];
                const isSearch = mode.type === 'search';

                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onSelectMode(mode.id)}
                    className="group w-full text-left px-4 sm:px-5 py-3.5 hover:bg-[#1e2433] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-[family-name:var(--font-pixel)] text-sm sm:text-base text-slate-100 group-hover:text-amber-300 transition-colors">
                          {mode.name}
                        </span>
                        <span className="text-xs font-[family-name:var(--font-mono)] tabular-nums text-slate-400">
                          {mode.cols}×{mode.rows} · {total} Monsters · Lv1–{maxLv}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                        {mode.description}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] font-[family-name:var(--font-mono)] tabular-nums text-slate-400">
                        <span className={isSearch ? 'text-sky-300' : 'text-emerald-300'}>
                          {isSearch ? 'Search Mode' : 'Battle Mode'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>HP {padNumber(mode.startHp, 2)}</span>
                        <span aria-hidden="true">·</span>
                        <span>LV {padNumber(mode.startLevel, 2)}</span>
                        {best !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-amber-300">
                              <Trophy className="w-3 h-3" />
                              Best {padNumber(best, 4)}s
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-[#232a3c] group-hover:bg-amber-400 text-slate-200 group-hover:text-[#0f1218] font-semibold text-xs transition-colors whitespace-nowrap">
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Rules, Sum Clue Diagram & Bestiary */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            {/* Core Twist Visual Diagram */}
            <div className="border border-[#2b3347] bg-[#151a25] p-5">
              <h2 className="font-[family-name:var(--font-pixel)] text-sm text-amber-300">
                How Clues Work
              </h2>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                A revealed number equals the <strong className="text-slate-100">sum of levels</strong> of all 8 neighboring monsters.
                In the example below, <span className="font-mono text-amber-300 font-bold">5</span> means Lv 2 + Lv 3.
              </p>

              <div className="mt-4 flex items-center gap-5">
                <div className="grid grid-cols-3 gap-1 p-1.5 bg-[#0e1118] border border-[#283044] shrink-0">
                  <div className="w-9 h-9 bg-[#161a24] border border-[#222838]" />
                  <div className="w-9 h-9 bg-[#1f2433] border border-[#3a435c] flex items-center justify-center relative">
                    <img src={monsterUrls[2]} alt="Lv 2 Bat" className="w-7 h-7 pixelated" />
                    <span className="absolute bottom-0 right-0.5 font-mono text-[9px] font-bold text-amber-300">2</span>
                  </div>
                  <div className="w-9 h-9 bg-[#161a24] border border-[#222838]" />
                  <div className="w-9 h-9 bg-[#161a24] border border-[#222838]" />
                  <div className="w-9 h-9 bg-[#161a24] border border-amber-400/70 flex items-center justify-center font-mono text-base font-bold text-amber-300">
                    5
                  </div>
                  <div className="w-9 h-9 bg-[#161a24] border border-[#222838]" />
                  <div className="w-9 h-9 bg-[#161a24] border border-[#222838]" />
                  <div className="w-9 h-9 bg-[#161a24] border border-[#222838]" />
                  <div className="w-9 h-9 bg-[#1f2433] border border-[#3a435c] flex items-center justify-center relative">
                    <img src={monsterUrls[3]} alt="Lv 3 Imp" className="w-7 h-7 pixelated" />
                    <span className="absolute bottom-0 right-0.5 font-mono text-[9px] font-bold text-amber-300">3</span>
                  </div>
                </div>

                <ul className="text-xs text-slate-300 space-y-2 leading-snug">
                  <li>
                    <strong className="text-emerald-300">Player Lv ≥ Monster:</strong> One-hit defeat, 0 damage taken.
                  </li>
                  <li>
                    <strong className="text-rose-300">Player Lv &lt; Monster:</strong> Player strikes first; monster hits back each turn it survives.
                  </li>
                  <li>
                    <strong className="text-amber-300">Level Up:</strong> Gain <span className="font-mono">2^(Lv-1)</span> EXP. Leveling up fully restores HP.
                  </li>
                </ul>
              </div>
            </div>

            {/* Monster Bestiary Table */}
            <div className="border border-[#2b3347] bg-[#151a25] p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-[family-name:var(--font-pixel)] text-sm text-slate-100">
                  Bestiary
                </h2>
                <span className="text-[11px] font-mono text-slate-400">
                  EXP = 2^(LV-1)
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {MONSTER_BESTIARY.map((m) => (
                  <div
                    key={m.level}
                    className="flex items-center gap-2 p-2 bg-[#11151f] border border-[#23293a]"
                  >
                    <img
                      src={monsterUrls[m.level]}
                      alt={m.name}
                      className="w-7 h-7 pixelated shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-200 truncate">
                        Lv{m.level} {m.name}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-amber-300">
                        +{m.exp} EX
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Controls Summary */}
            <div className="border border-[#2b3347] bg-[#151a25] p-5 text-xs text-slate-300 space-y-1.5">
              <h2 className="font-[family-name:var(--font-pixel)] text-sm text-slate-100 mb-2">
                Controls
              </h2>
              <p>
                <strong className="text-slate-100">Left-Click / Tap:</strong> Open floor, attack monster, or smart-chord satisfied clues.
              </p>
              <p>
                <strong className="text-slate-100">Right-Click / Keys 0–9:</strong> Mark suspected monster levels (or use the Mark toolbar).
              </p>
              <p>
                <strong className="text-slate-100">Wheel / Pinch / Drag:</strong> Zoom and pan freely across 50×25 HUGE dungeons.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
