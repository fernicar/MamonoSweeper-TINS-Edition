import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameCanvas, type HoveredCellInfo } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { HelpModal } from './components/HelpModal';
import { MonsterRadar } from './components/MonsterRadar';
import { ResultModal } from './components/ResultModal';
import { TitleScreen } from './components/TitleScreen';
import { audioEngine } from './game/audio';
import {
  chordOpenCell,
  cloneGrid,
  createEmptyGrid,
  createInitialPlayer,
  cycleCellMark,
  getRemainingCounts,
  openOrAttackCell,
  populateGridSafe,
  setCellMark,
} from './game/engine';
import {
  getModeById,
  loadSaveData,
  persistSaveData,
} from './game/modes';
import type {
  BoardActionResult,
  Cell,
  FloatingEffect,
  GameModeConfig,
  GamePhase,
  ModeId,
  PlayerState,
  SaveData,
} from './game/types';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [mode, setMode] = useState<GameModeConfig>(() => getModeById('easy'));
  const [grid, setGrid] = useState<Cell[][]>(() => createEmptyGrid(getModeById('easy')));
  const [isPopulated, setIsPopulated] = useState(false);
  const [player, setPlayer] = useState<PlayerState>(() =>
    createInitialPlayer(getModeById('easy'))
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeTool, setActiveTool] = useState<'open' | 'mark'>('open');
  const [activeMarkValue, setActiveMarkValue] = useState(1);
  const [hoveredInfo, setHoveredInfo] = useState<HoveredCellInfo | null>(null);
  const [effects, setEffects] = useState<FloatingEffect[]>([]);
  const [levelFlashKey, setLevelFlashKey] = useState(0);
  const [isShaking, setIsShaking] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [fatalMonsterLevel, setFatalMonsterLevel] = useState<number | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [zoomSignal, setZoomSignal] = useState<{
    seq: number;
    action: 'in' | 'out' | 'fit';
  }>({ seq: 0, action: 'fit' });

  const effectIdRef = useRef(1);
  const shakeTimerRef = useRef<number | null>(null);

  const triggerDamageShake = useCallback(() => {
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    setIsShaking(false);
    window.requestAnimationFrame(() => {
      setIsShaking(true);
      shakeTimerRef.current = window.setTimeout(() => {
        setIsShaking(false);
        shakeTimerRef.current = null;
      }, 300);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  // Sync audio preferences on mount & updates
  useEffect(() => {
    audioEngine.setPreferences(saveData.soundEnabled, saveData.bgmEnabled);
    persistSaveData(saveData);
  }, [saveData]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlockOnce = () => {
      audioEngine.unlock();
      if (phase === 'title') {
        audioEngine.startBgm('title');
      }
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, [phase]);

  // Game clock ticking only during active play
  useEffect(() => {
    if (phase !== 'playing') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => Math.min(9999, prev + 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase]);

  // Escape closes Help modal or switches back to Open tool
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showHelp) {
          setShowHelp(false);
        } else if (activeTool === 'mark') {
          setActiveTool('open');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showHelp, activeTool]);

  const pushEffects = useCallback(
    (incoming: BoardActionResult['effects']) => {
      if (incoming.length === 0) return;
      const now = performance.now();
      const added: FloatingEffect[] = incoming.map((e) => ({
        ...e,
        id: effectIdRef.current++,
        createdAt: now,
      }));
      setEffects((prev) => {
        const fresh = prev.filter((item) => now - item.createdAt < 1200);
        return [...fresh, ...added];
      });
    },
    []
  );

  const recordVictory = useCallback(
    (clearedMode: GameModeConfig, finalTime: number) => {
      audioEngine.playClear();
      setSaveData((prev) => {
        const prevBest = prev.bestTimes[clearedMode.id];
        const beatBest = prevBest === undefined || finalTime < prevBest;
        setIsNewRecord(beatBest);
        return {
          ...prev,
          bestTimes: beatBest
            ? { ...prev.bestTimes, [clearedMode.id]: finalTime }
            : prev.bestTimes,
          clears: {
            ...prev.clears,
            [clearedMode.id]: (prev.clears[clearedMode.id] ?? 0) + 1,
          },
        };
      });
    },
    []
  );

  const startDungeon = useCallback((modeId: ModeId) => {
    const cfg = getModeById(modeId);
    audioEngine.unlock();
    audioEngine.playUiClick();
    audioEngine.startBgm('play');

    setMode(cfg);
    setGrid(createEmptyGrid(cfg));
    setIsPopulated(false);
    setPlayer(createInitialPlayer(cfg));
    setElapsedSeconds(0);
    setActiveTool('open');
    setActiveMarkValue(1);
    setHoveredInfo(null);
    setEffects([]);
    setIsNewRecord(false);
    setFatalMonsterLevel(null);
    setShowHelp(false);
    setPhase('ready');
    setZoomSignal((s) => ({ seq: s.seq + 1, action: 'fit' }));
  }, []);

  const handleRestart = useCallback(() => {
    startDungeon(mode.id);
  }, [mode.id, startDungeon]);

  const handleReturnTitle = useCallback(() => {
    audioEngine.playUiClick();
    audioEngine.startBgm('title');
    setPhase('title');
    setShowHelp(false);
    setHoveredInfo(null);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSaveData((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const handleToggleBgm = useCallback(() => {
    setSaveData((prev) => ({ ...prev, bgmEnabled: !prev.bgmEnabled }));
  }, []);

  const processActionFeedback = useCallback(
    (result: BoardActionResult, currentMode: GameModeConfig, currentTime: number) => {
      pushEffects(result.effects);

      if (result.combat) {
        if (!result.combat.victory) {
          setFatalMonsterLevel(result.combat.monsterLevel);
          triggerDamageShake();
          audioEngine.playDamage();
          audioEngine.playGameOver();
          setPhase('gameover');
          return;
        }

        audioEngine.playSlay(result.combat.monsterLevel);
        if (result.combat.damageTaken > 0) {
          triggerDamageShake();
          audioEngine.playDamage();
        }
        if (result.combat.leveledUp) {
          setLevelFlashKey((k) => k + 1);
          audioEngine.playLevelUp();
        }
      } else if (result.openedCount > 3) {
        audioEngine.playCascade();
      } else if (result.openedCount > 0) {
        audioEngine.playOpen();
      }

      if (result.phaseAfter === 'clear') {
        setPhase('clear');
        recordVictory(currentMode, currentTime);
      } else if (result.phaseAfter === 'gameover') {
        audioEngine.playGameOver();
        setPhase('gameover');
      } else {
        setPhase('playing');
      }
    },
    [pushEffects, recordVictory, triggerDamageShake]
  );

  const handleOpenCell = useCallback(
    (x: number, y: number) => {
      if (phase !== 'ready' && phase !== 'playing') return;

      const workingGrid = isPopulated
        ? cloneGrid(grid)
        : populateGridSafe(mode, x, y);
      const workingPlayer: PlayerState = {
        ...player,
        expArray: [...player.expArray],
      };

      const result = openOrAttackCell(workingGrid, workingPlayer, mode, x, y);
      if (!result.changed && isPopulated) return;

      if (!isPopulated) {
        setIsPopulated(true);
      }
      setGrid(workingGrid);
      setPlayer(workingPlayer);
      processActionFeedback(result, mode, elapsedSeconds);
    },
    [phase, isPopulated, grid, mode, player, elapsedSeconds, processActionFeedback]
  );

  const handleChordCell = useCallback(
    (x: number, y: number) => {
      if (phase !== 'playing' || !isPopulated) return;

      const workingGrid = cloneGrid(grid);
      const workingPlayer: PlayerState = {
        ...player,
        expArray: [...player.expArray],
      };

      const result = chordOpenCell(workingGrid, workingPlayer, mode, x, y);
      if (!result.changed) return;

      setGrid(workingGrid);
      setPlayer(workingPlayer);
      processActionFeedback(result, mode, elapsedSeconds);
    },
    [phase, isPopulated, grid, player, mode, elapsedSeconds, processActionFeedback]
  );

  const handleCycleMark = useCallback(
    (x: number, y: number, reverse = false) => {
      if (phase !== 'ready' && phase !== 'playing') return;
      const workingGrid = cloneGrid(grid);
      const res = cycleCellMark(workingGrid, mode, x, y, reverse);
      if (!res.changed) return;

      audioEngine.playMark(res.newMark);
      setGrid(workingGrid);

      if (res.phaseAfter === 'clear') {
        setPhase('clear');
        recordVictory(mode, elapsedSeconds);
      }
    },
    [phase, grid, mode, elapsedSeconds, recordVictory]
  );

  const handleSetMark = useCallback(
    (x: number, y: number, mark: number) => {
      if (phase !== 'ready' && phase !== 'playing') return;
      const workingGrid = cloneGrid(grid);
      const res = setCellMark(workingGrid, mode, x, y, mark);
      if (!res.changed) return;

      audioEngine.playMark(mark);
      setGrid(workingGrid);

      if (res.phaseAfter === 'clear') {
        setPhase('clear');
        recordVictory(mode, elapsedSeconds);
      }
    },
    [phase, grid, mode, elapsedSeconds, recordVictory]
  );

  const remainingCounts = useMemo(
    () => getRemainingCounts(grid, mode, isPopulated),
    [grid, mode, isPopulated]
  );

  if (phase === 'title') {
    return (
      <TitleScreen
        saveData={saveData}
        onSelectMode={startDungeon}
        onToggleSound={handleToggleSound}
        onToggleBgm={handleToggleBgm}
      />
    );
  }

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col bg-[#0d1017] text-[#eef0f5] relative ${
        isShaking ? 'animate-damage-shake' : ''
      }`}
    >
      {/* Golden Level-Up Screen Flash */}
      {levelFlashKey > 0 && (
        <div
          key={`flash-${levelFlashKey}`}
          className="pointer-events-none fixed inset-0 z-20 bg-amber-300/35 animate-level-flash"
        />
      )}

      {/* Top Status HUD */}
      <GameHud
        mode={mode}
        player={player}
        elapsedSeconds={elapsedSeconds}
        saveData={saveData}
        onRestart={handleRestart}
        onReturnTitle={handleReturnTitle}
        onOpenHelp={() => setShowHelp(true)}
        onToggleSound={handleToggleSound}
        onToggleBgm={handleToggleBgm}
        onZoom={(action) => setZoomSignal((s) => ({ seq: s.seq + 1, action }))}
      />

      {/* Interactive Pixel Dungeon Canvas */}
      <GameCanvas
        grid={grid}
        mode={mode}
        player={player}
        phase={phase}
        activeTool={activeTool}
        activeMarkValue={activeMarkValue}
        effects={effects}
        zoomSignal={zoomSignal}
        onOpenCell={handleOpenCell}
        onChordCell={handleChordCell}
        onCycleMark={handleCycleMark}
        onSetMark={handleSetMark}
        onHoverChange={setHoveredInfo}
      />

      {/* Bottom Monster Radar & Quick-Mark Strip */}
      <MonsterRadar
        mode={mode}
        player={player}
        remainingCounts={remainingCounts}
        activeTool={activeTool}
        activeMarkValue={activeMarkValue}
        hoveredInfo={hoveredInfo}
        onSelectOpenTool={() => setActiveTool('open')}
        onSelectMarkLevel={(lv) => {
          setActiveMarkValue(lv);
          setActiveTool('mark');
        }}
      />

      {/* Victory / Game Over Modal */}
      {(phase === 'clear' || phase === 'gameover') && (
        <ResultModal
          outcome={phase}
          mode={mode}
          player={player}
          elapsedSeconds={elapsedSeconds}
          isNewRecord={isNewRecord}
          fatalMonsterLevel={fatalMonsterLevel}
          onPlayAgain={handleRestart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Mid-Game Field Guide Modal */}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}
