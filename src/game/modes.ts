import type { CombatPreview, GameModeConfig, ModeId, SaveData } from './types';

export interface MonsterInfo {
  level: number;
  name: string;
  title: string;
  accent: string;
  exp: number;
}

export const MONSTER_BESTIARY: MonsterInfo[] = [
  { level: 1, name: 'Slime', title: 'Moss Droplet', accent: '#4ade80', exp: 1 },
  { level: 2, name: 'Cave Bat', title: 'Dusk Flitter', accent: '#a78bfa', exp: 2 },
  { level: 3, name: 'Imp', title: 'Ember Trickster', accent: '#fb923c', exp: 4 },
  { level: 4, name: 'Skull Knight', title: 'Crypt Guard', accent: '#e2e8f0', exp: 8 },
  { level: 5, name: 'Iron Orc', title: 'Shield Brute', accent: '#2dd4bf', exp: 16 },
  { level: 6, name: 'Gargoyle', title: 'Cinder Fiend', accent: '#f87171', exp: 32 },
  { level: 7, name: 'Dark Lich', title: 'Hex Weaver', accent: '#818cf8', exp: 64 },
  { level: 8, name: 'Wyvern', title: 'Dread Drake', accent: '#f43f5e', exp: 128 },
  { level: 9, name: 'Demon Lord', title: 'King Mamono', accent: '#facc15', exp: 256 },
];

export const GAME_MODES: GameModeConfig[] = [
  {
    id: 'easy',
    name: 'EASY',
    shortName: 'EASY',
    description: 'Compact dungeon with monsters up to Lv 5. Ideal for learning sum-clue deduction.',
    cols: 16,
    rows: 16,
    startHp: 10,
    startLevel: 1,
    monsters: [10, 8, 6, 4, 2],
    expThresholds: [7, 20, 42, 70],
    type: 'battle',
  },
  {
    id: 'normal',
    name: 'NORMAL',
    shortName: 'NORMAL',
    description: 'Classic 30×16 expedition. Hunt 99 monsters across five tiers to clear the floor.',
    cols: 30,
    rows: 16,
    startHp: 10,
    startLevel: 1,
    monsters: [33, 27, 20, 13, 6],
    expThresholds: [10, 50, 110, 200],
    type: 'battle',
  },
  {
    id: 'extreme',
    name: 'EXTREME',
    shortName: 'EXTREME',
    description: 'Dense 125-monster ambush with equal numbers of Lv 1 through Lv 5 threats.',
    cols: 30,
    rows: 16,
    startHp: 10,
    startLevel: 1,
    monsters: [25, 25, 25, 25, 25],
    expThresholds: [10, 50, 130, 290],
    type: 'battle',
  },
  {
    id: 'blind',
    name: 'BLIND',
    shortName: 'BLIND',
    description: 'Pure deduction mode. Start at Lv 0 with 1 HP — mark every monster with its exact level.',
    cols: 30,
    rows: 16,
    startHp: 1,
    startLevel: 0,
    monsters: [33, 27, 20, 13, 6],
    expThresholds: [],
    type: 'search',
  },
  {
    id: 'huge',
    name: 'HUGE',
    shortName: 'HUGE',
    description: 'Massive 50×25 labyrinth scaling all the way to the Lv 9 Demon Lord.',
    cols: 50,
    rows: 25,
    startHp: 30,
    startLevel: 1,
    monsters: [52, 46, 40, 36, 30, 24, 18, 13, 1],
    expThresholds: [15, 80, 200, 420, 800, 1450, 2400, 3800],
    type: 'battle',
  },
  {
    id: 'huge_extreme',
    name: 'HUGE × EXTREME',
    shortName: 'HUGE×EXT',
    description: '324 monsters, 36 of every level from Lv 1 to Lv 9, with only 10 HP.',
    cols: 50,
    rows: 25,
    startHp: 10,
    startLevel: 1,
    monsters: [36, 36, 36, 36, 36, 36, 36, 36, 36],
    expThresholds: [12, 65, 180, 400, 880, 1850, 3800, 7600],
    type: 'battle',
  },
  {
    id: 'huge_blind',
    name: 'HUGE × BLIND',
    shortName: 'HUGE×BLIND',
    description: 'Grandmaster 50×25 pure search challenge. Deduce and mark all 260 monsters.',
    cols: 50,
    rows: 25,
    startHp: 1,
    startLevel: 0,
    monsters: [52, 46, 40, 36, 30, 24, 18, 13, 1],
    expThresholds: [],
    type: 'search',
  },
];

export function getModeById(id: ModeId): GameModeConfig {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}

export function getTotalMonsters(mode: GameModeConfig): number {
  return mode.monsters.reduce((acc, n) => acc + n, 0);
}

export function getMonsterExp(level: number): number {
  if (level <= 0) return 0;
  return Math.pow(2, level - 1);
}

/**
 * Deterministic turn-based combat simulation where the player strikes first.
 */
export function calculateCombat(
  monsterLevel: number,
  playerLevel: number,
  playerHp: number
): CombatPreview {
  const expReward = getMonsterExp(monsterLevel);

  if (playerLevel <= 0) {
    return {
      victory: false,
      damageTaken: monsterLevel,
      remainingHp: 0,
      hitsToKill: Infinity,
      expReward,
      risk: 'lethal',
    };
  }

  let pLife = playerHp;
  let eLife = monsterLevel;
  let hits = 0;

  while (pLife > 0 && eLife > 0) {
    // Player strikes first
    eLife -= playerLevel;
    hits += 1;
    if (eLife <= 0) {
      const damageTaken = playerHp - pLife;
      return {
        victory: true,
        damageTaken,
        remainingHp: pLife,
        hitsToKill: hits,
        expReward,
        risk: damageTaken === 0 ? 'safe' : 'damage',
      };
    }
    // Enemy counter-attacks
    pLife -= monsterLevel;
  }

  return {
    victory: false,
    damageTaken: playerHp,
    remainingHp: 0,
    hitsToKill: Math.ceil(monsterLevel / playerLevel),
    expReward,
    risk: 'lethal',
  };
}

export function getNextExpRequired(level: number, expArray: number[]): number | null {
  if (level <= 0 || expArray.length === 0) return null;
  const idx = level - 1;
  if (idx >= expArray.length) return null;
  return expArray[idx];
}

const STORAGE_KEY = 'mamono_sweeper_save_v1';

const DEFAULT_SAVE: SaveData = {
  bestTimes: {},
  clears: {},
  soundEnabled: true,
  bgmEnabled: true,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestTimes: parsed.bestTimes ?? {},
      clears: parsed.clears ?? {},
      soundEnabled: parsed.soundEnabled ?? true,
      bgmEnabled: parsed.bgmEnabled ?? true,
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function padNumber(n: number, width: number): string {
  const clamped = Math.max(0, Math.floor(n));
  const maxVal = Math.pow(10, width) - 1;
  return String(Math.min(clamped, maxVal)).padStart(width, '0');
}
