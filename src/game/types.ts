export type ModeId =
  | 'easy'
  | 'normal'
  | 'extreme'
  | 'blind'
  | 'huge'
  | 'huge_extreme'
  | 'huge_blind';

export type ModeType = 'battle' | 'search';

export type GamePhase = 'title' | 'ready' | 'playing' | 'clear' | 'gameover';

export interface GameModeConfig {
  id: ModeId;
  name: string;
  shortName: string;
  description: string;
  cols: number;
  rows: number;
  startHp: number;
  startLevel: number;
  monsters: number[]; // Index 0 = Lv1 count, ..., Index 8 = Lv9 count
  expThresholds: number[]; // Cumulative EXP required to reach Lv2, Lv3, ...
  type: ModeType;
}

export interface Cell {
  x: number;
  y: number;
  level: number; // 0 = empty, 1..9 = monster level
  num: number; // Sum of levels of all 8 surrounding monsters
  open: boolean;
  mark: number; // 0 = unmarked, 1..9 = player's guessed monster level
  alive: boolean; // True if monster has not been defeated yet
  fatal?: boolean; // Marks the monster that killed the player
  slain?: boolean; // True if a monster originally lived here and was defeated
}

export interface PlayerState {
  life: number;
  maxLife: number;
  level: number;
  ex: number;
  expArray: number[];
  slainCount: number;
  totalMonsters: number;
}

export interface CombatPreview {
  victory: boolean;
  damageTaken: number;
  remainingHp: number;
  hitsToKill: number;
  expReward: number;
  risk: 'safe' | 'damage' | 'lethal';
}

export interface FloatingEffect {
  id: number;
  x: number; // grid col
  y: number; // grid row
  text: string;
  color: string;
  kind: 'exp' | 'damage' | 'levelup' | 'slash' | 'open';
  createdAt: number;
}

export interface BoardActionResult {
  changed: boolean;
  openedCount: number;
  combat?: {
    monsterLevel: number;
    victory: boolean;
    damageTaken: number;
    expGained: number;
    leveledUp: boolean;
    newLevel: number;
    x: number;
    y: number;
  };
  phaseAfter: GamePhase;
  effects: Omit<FloatingEffect, 'id' | 'createdAt'>[];
}

export interface SaveData {
  bestTimes: Partial<Record<ModeId, number>>;
  clears: Partial<Record<ModeId, number>>;
  soundEnabled: boolean;
  bgmEnabled: boolean;
}
