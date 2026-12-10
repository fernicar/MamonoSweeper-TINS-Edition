import {
  calculateCombat,
  getMonsterExp,
  getNextExpRequired,
  getTotalMonsters,
} from './modes';
import type {
  BoardActionResult,
  Cell,
  GameModeConfig,
  GamePhase,
  PlayerState,
} from './types';

const NEIGHBOR_DELTAS: readonly [number, number][] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

export function createInitialPlayer(mode: GameModeConfig): PlayerState {
  return {
    life: mode.startHp,
    maxLife: mode.startHp,
    level: mode.startLevel,
    ex: 0,
    expArray: [...mode.expThresholds],
    slainCount: 0,
    totalMonsters: getTotalMonsters(mode),
  };
}

export function createEmptyGrid(mode: GameModeConfig): Cell[][] {
  const grid: Cell[][] = [];
  for (let y = 0; y < mode.rows; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < mode.cols; x++) {
      row.push({
        x,
        y,
        level: 0,
        num: 0,
        open: false,
        mark: 0,
        alive: false,
      });
    }
    grid.push(row);
  }
  return grid;
}

export function cloneGrid(grid: Cell[][]): Cell[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

/**
 * Generates monsters safely around the first clicked coordinate (safeX, safeY).
 * Keeps the 3x3 zone around the first click clear whenever possible so the
 * player opens into a guaranteed 0-sum clearing with immediate logical clues.
 */
export function populateGridSafe(
  mode: GameModeConfig,
  safeX: number,
  safeY: number
): Cell[][] {
  const grid = createEmptyGrid(mode);
  const monsterPool: number[] = [];

  mode.monsters.forEach((count, idx) => {
    const lv = idx + 1;
    for (let i = 0; i < count; i++) {
      monsterPool.push(lv);
    }
  });

  const preferredCandidates: [number, number][] = [];
  const fallbackCandidates: [number, number][] = [];

  for (let y = 0; y < mode.rows; y++) {
    for (let x = 0; x < mode.cols; x++) {
      if (x === safeX && y === safeY) continue;
      if (Math.abs(x - safeX) <= 1 && Math.abs(y - safeY) <= 1) {
        fallbackCandidates.push([x, y]);
      } else {
        preferredCandidates.push([x, y]);
      }
    }
  }

  // Fisher-Yates shuffle
  const shuffle = <T,>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };

  shuffle(preferredCandidates);
  shuffle(fallbackCandidates);
  shuffle(monsterPool);

  const placementOrder =
    preferredCandidates.length >= monsterPool.length
      ? preferredCandidates
      : [...preferredCandidates, ...fallbackCandidates];

  for (let i = 0; i < monsterPool.length && i < placementOrder.length; i++) {
    const [mx, my] = placementOrder[i];
    grid[my][mx].level = monsterPool[i];
    grid[my][mx].alive = true;
  }

  // Calculate 8-neighbor monster level sums
  for (let y = 0; y < mode.rows; y++) {
    for (let x = 0; x < mode.cols; x++) {
      let sum = 0;
      for (const [dx, dy] of NEIGHBOR_DELTAS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < mode.cols && ny >= 0 && ny < mode.rows) {
          sum += grid[ny][nx].level;
        }
      }
      grid[y][x].num = sum;
    }
  }

  return grid;
}

/**
 * Flood-fills contiguous empty tiles starting from (startX, startY).
 * Only reveals non-monster cells; stops expanding past cells where num > 0.
 */
function floodRevealEmpty(
  grid: Cell[][],
  startX: number,
  startY: number
): number {
  const rows = grid.length;
  const cols = grid[0].length;
  const queue: [number, number][] = [[startX, startY]];
  let opened = 0;

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    const cell = grid[cy][cx];

    if (cell.open) continue;
    if (cell.level > 0 && cell.alive) continue;

    cell.open = true;
    cell.mark = 0;
    opened += 1;

    if (cell.num === 0) {
      for (const [dx, dy] of NEIGHBOR_DELTAS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
          const neighbor = grid[ny][nx];
          if (!neighbor.open && !(neighbor.level > 0 && neighbor.alive)) {
            queue.push([nx, ny]);
          }
        }
      }
    }
  }

  return opened;
}

export function revealAllRemaining(grid: Cell[][]): void {
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const cell = grid[y][x];
      if (!cell.open) {
        cell.open = true;
      }
    }
  }
}

export function checkVictory(grid: Cell[][], mode: GameModeConfig): boolean {
  if (mode.type === 'battle') {
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[y].length; x++) {
        const cell = grid[y][x];
        if (cell.level > 0 && cell.alive) {
          return false;
        }
      }
    }
    return true;
  }

  // Search (BLIND) mode: every monster must be marked with its exact level,
  // and no empty cell may carry a false mark.
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const cell = grid[y][x];
      if (cell.level > 0) {
        if (cell.mark !== cell.level) return false;
      } else {
        if (cell.mark !== 0) return false;
      }
    }
  }
  return true;
}

/**
 * Mutates `grid` and `player` in place (caller clones if desired) to process
 * opening a tile or attacking a hidden monster.
 */
export function openOrAttackCell(
  grid: Cell[][],
  player: PlayerState,
  mode: GameModeConfig,
  x: number,
  y: number
): BoardActionResult {
  const cell = grid[y]?.[x];
  if (!cell || cell.open) {
    return { changed: false, openedCount: 0, phaseAfter: 'playing', effects: [] };
  }

  // In Search (BLIND) mode, protect marked tiles from accidental suicidal clicks
  if (mode.type === 'search' && cell.mark > 0) {
    return { changed: false, openedCount: 0, phaseAfter: 'playing', effects: [] };
  }

  const effects: BoardActionResult['effects'] = [];

  // Empty tile
  if (cell.level === 0 || !cell.alive) {
    const openedCount = floodRevealEmpty(grid, x, y);
    let phaseAfter: GamePhase = 'playing';
    if (checkVictory(grid, mode)) {
      phaseAfter = 'clear';
      revealAllRemaining(grid);
    }
    return {
      changed: openedCount > 0,
      openedCount,
      phaseAfter,
      effects,
    };
  }

  // Monster combat!
  const outcome = calculateCombat(cell.level, player.level, player.life);

  if (!outcome.victory) {
    player.life = 0;
    cell.fatal = true;
    cell.open = true;
    revealAllRemaining(grid);
    effects.push({
      x,
      y,
      text: `-${outcome.damageTaken} HP`,
      color: '#ef4444',
      kind: 'damage',
    });
    return {
      changed: true,
      openedCount: 1,
      combat: {
        monsterLevel: cell.level,
        victory: false,
        damageTaken: outcome.damageTaken,
        expGained: 0,
        leveledUp: false,
        newLevel: player.level,
        x,
        y,
      },
      phaseAfter: 'gameover',
      effects,
    };
  }

  // Monster defeated!
  const expGained = getMonsterExp(cell.level);
  player.life = outcome.remainingHp;
  player.ex += expGained;
  player.slainCount += 1;

  cell.alive = false;
  cell.slain = true;
  cell.mark = 0;

  let leveledUp = false;
  let nextReq = getNextExpRequired(player.level, player.expArray);
  while (nextReq !== null && player.ex >= nextReq) {
    player.level += 1;
    player.life = player.maxLife;
    leveledUp = true;
    nextReq = getNextExpRequired(player.level, player.expArray);
  }

  effects.push({
    x,
    y,
    text: `+${expGained} EX`,
    color: '#fbbf24',
    kind: 'exp',
  });

  if (outcome.damageTaken > 0) {
    effects.push({
      x,
      y,
      text: `-${outcome.damageTaken} HP`,
      color: '#f87171',
      kind: 'damage',
    });
  }

  if (leveledUp) {
    effects.push({
      x,
      y,
      text: `LV ${player.level}!`,
      color: '#fde047',
      kind: 'levelup',
    });
  }

  // Open the defeated monster's cell; if its clue num is 0, cascade empty neighbors
  const openedCount = floodRevealEmpty(grid, x, y);

  let phaseAfter: GamePhase = 'playing';
  if (checkVictory(grid, mode)) {
    phaseAfter = 'clear';
    revealAllRemaining(grid);
  }

  return {
    changed: true,
    openedCount,
    combat: {
      monsterLevel: cell.level,
      victory: true,
      damageTaken: outcome.damageTaken,
      expGained,
      leveledUp,
      newLevel: player.level,
      x,
      y,
    },
    phaseAfter,
    effects,
  };
}

/**
 * Sets a specific mark (0..maxLevel) on a closed tile.
 */
export function setCellMark(
  grid: Cell[][],
  mode: GameModeConfig,
  x: number,
  y: number,
  markValue: number
): { changed: boolean; phaseAfter: GamePhase } {
  const cell = grid[y]?.[x];
  if (!cell || cell.open) {
    return { changed: false, phaseAfter: 'playing' };
  }

  const maxLv = mode.monsters.length;
  const clamped = markValue < 0 || markValue > maxLv ? 0 : markValue;
  if (cell.mark === clamped) {
    return { changed: false, phaseAfter: 'playing' };
  }

  cell.mark = clamped;

  if (mode.type === 'search' && checkVictory(grid, mode)) {
    revealAllRemaining(grid);
    return { changed: true, phaseAfter: 'clear' };
  }

  return { changed: true, phaseAfter: 'playing' };
}

/**
 * Cycles a closed tile's mark through 0 -> 1 -> ... -> maxLevel -> 0.
 */
export function cycleCellMark(
  grid: Cell[][],
  mode: GameModeConfig,
  x: number,
  y: number,
  reverse = false
): { changed: boolean; newMark: number; phaseAfter: GamePhase } {
  const cell = grid[y]?.[x];
  if (!cell || cell.open) {
    return { changed: false, newMark: 0, phaseAfter: 'playing' };
  }

  const maxLv = mode.monsters.length;
  const next = reverse
    ? (cell.mark + maxLv) % (maxLv + 1)
    : (cell.mark + 1) % (maxLv + 1);

  const res = setCellMark(grid, mode, x, y, next);
  return { changed: res.changed, newMark: next, phaseAfter: res.phaseAfter };
}

/**
 * Computes accounted neighbor level sum around an open tile for smart chording
 * and optional hover arithmetic display.
 */
export function getNeighborSummary(grid: Cell[][], x: number, y: number) {
  const rows = grid.length;
  const cols = grid[0].length;
  let slainSum = 0;
  let markedSum = 0;
  let closedUnmarked: Cell[] = [];

  for (const [dx, dy] of NEIGHBOR_DELTAS) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
    const neighbor = grid[ny][nx];
    if (neighbor.open && neighbor.slain) {
      slainSum += neighbor.level;
    } else if (!neighbor.open) {
      if (neighbor.mark > 0) {
        markedSum += neighbor.mark;
      } else {
        closedUnmarked.push(neighbor);
      }
    }
  }

  const cell = grid[y][x];
  const accounted = slainSum + markedSum;
  const remaining = cell.num - accounted;

  return {
    slainSum,
    markedSum,
    accounted,
    remaining,
    closedUnmarked,
  };
}

/**
 * Smart Chord on an open clue tile:
 * If the sum of slain monsters + marked closed neighbors equals the tile's clue sum,
 * automatically opens all remaining unmarked closed neighbors!
 */
export function chordOpenCell(
  grid: Cell[][],
  player: PlayerState,
  mode: GameModeConfig,
  x: number,
  y: number
): BoardActionResult {
  const cell = grid[y]?.[x];
  if (!cell || !cell.open || cell.num === 0) {
    return { changed: false, openedCount: 0, phaseAfter: 'playing', effects: [] };
  }

  const summary = getNeighborSummary(grid, x, y);
  if (summary.remaining !== 0 || summary.closedUnmarked.length === 0) {
    return { changed: false, openedCount: 0, phaseAfter: 'playing', effects: [] };
  }

  let totalOpened = 0;
  let lastCombat: BoardActionResult['combat'];
  const allEffects: BoardActionResult['effects'] = [];
  let phaseAfter: GamePhase = 'playing';

  for (const target of summary.closedUnmarked) {
    if (target.open) continue;
    const res = openOrAttackCell(grid, player, mode, target.x, target.y);
    if (res.changed) {
      totalOpened += res.openedCount;
      if (res.combat) lastCombat = res.combat;
      allEffects.push(...res.effects);
      phaseAfter = res.phaseAfter;
      if (phaseAfter === 'gameover' || phaseAfter === 'clear') {
        break;
      }
    }
  }

  return {
    changed: totalOpened > 0 || Boolean(lastCombat),
    openedCount: totalOpened,
    combat: lastCombat,
    phaseAfter,
    effects: allEffects,
  };
}

/**
 * Returns remaining monster count per level (1..maxLevel).
 * - In Battle mode: counts living monsters of each level.
 * - In Search (BLIND) mode: starts with total count per level minus placed marks of that level.
 */
export function getRemainingCounts(
  grid: Cell[][],
  mode: GameModeConfig,
  isPopulated: boolean
): number[] {
  const counts = [...mode.monsters];
  if (!isPopulated) {
    return counts;
  }

  if (mode.type === 'battle') {
    const aliveCounts = new Array(mode.monsters.length).fill(0);
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[y].length; x++) {
        const cell = grid[y][x];
        if (cell.level > 0 && cell.alive) {
          aliveCounts[cell.level - 1] += 1;
        }
      }
    }
    return aliveCounts;
  }

  // Search mode: total - placed marks of each level
  const markCounts = new Array(mode.monsters.length).fill(0);
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const cell = grid[y][x];
      if (!cell.open && cell.mark >= 1 && cell.mark <= mode.monsters.length) {
        markCounts[cell.mark - 1] += 1;
      }
    }
  }

  return counts.map((total, idx) => total - markCounts[idx]);
}
