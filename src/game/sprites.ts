// Procedural 16x16 retro pixel art spritesheet generator.
// Every monster (Lv 1..9) and the Hero Knight are authored as crisp 16x16 pixel matrices
// and cached as offscreen canvases + PNG data URLs for instant nearest-neighbor rendering.

interface SpriteSpec {
  grid: string[];
  palette: Record<string, string>;
}

const OUTLINE = '#0b0e14';

// 16x16 pixel art definitions (16 chars per row, 16 rows)
const MONSTER_SPECS: Record<number, SpriteSpec> = {
  // Lv 1: Moss Slime (bouncy green droplet with bright eyes)
  1: {
    palette: {
      k: OUTLINE,
      g: '#22c55e',
      l: '#86efac',
      d: '#15803d',
      w: '#ffffff',
      e: '#0f172a',
    },
    grid: [
      '................',
      '................',
      '.......kk.......',
      '......kggk......',
      '.....kglggk.....',
      '....kglggggk....',
      '...kgglgggggk...',
      '..kggggggggggk..',
      '..kggwkggwkggk..',
      '..kggwekgewggk..',
      '.kggggggggggggk.',
      '.kgggggddgggggk.',
      '.kggddddddddggk.',
      '..kddddddddddk..',
      '...kkkkkkkkkk...',
      '................',
    ],
  },

  // Lv 2: Cave Bat (violet winged flitter with glowing amber eyes)
  2: {
    palette: {
      k: OUTLINE,
      p: '#8b5cf6',
      l: '#c4b5fd',
      d: '#4c1d95',
      y: '#fbbf24',
      w: '#f8fafc',
    },
    grid: [
      '................',
      '................',
      '.....k....k.....',
      '....kpk..kpk....',
      '.kk.kppkkppk.kk.',
      'kppkkppllppkkppk',
      'kpplpppyyppplppk',
      'kppdppppppppdppk',
      'kpd.kppwwppk.dpk',
      '.k..kppppppk..k.',
      '....kppddppk....',
      '.....kddddk.....',
      '......k..k......',
      '.....k....k.....',
      '................',
      '................',
    ],
  },

  // Lv 3: Ember Imp (crimson-orange horned trickster with pitchfork grin)
  3: {
    palette: {
      k: OUTLINE,
      r: '#f97316',
      l: '#fdba74',
      d: '#c2410c',
      h: '#fde68a',
      y: '#fef08a',
      w: '#ffffff',
    },
    grid: [
      '................',
      '...kk......kk...',
      '...khk....khk...',
      '....kdkkkkdk....',
      '...krrrrrrrrk...',
      '..krrlrrrrlrrk..',
      '..krrykrrykrk...',
      '..krrrrrrrrrrk..',
      '...krrwwwwrrk...',
      '....krrrrrrk....',
      '..kkdrrrrrrdkk..',
      '.krrkddddddkrrk.',
      '..kk.kddddk.kk..',
      '....kdk..kdk....',
      '....kk....kk....',
      '................',
    ],
  },

  // Lv 4: Skull Knight (ivory skeletal warrior with glowing eyes & steel blade)
  4: {
    palette: {
      k: OUTLINE,
      w: '#f1f5f9',
      s: '#94a3b8',
      d: '#475569',
      y: '#f59e0b',
      b: '#38bdf8',
    },
    grid: [
      '................',
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwwwwwwwk...',
      '...kwwywwywwk...',
      '...kwwkwwkwwk...',
      '....kwwsswwk....',
      '....kwkwkwkk..k.',
      '...kksssssskkbk.',
      '..kssddddddssbk.',
      '..kskdddddkssbk.',
      '..kk.kddddk.kkk.',
      '.....ks..sk..k..',
      '....ksk..ksk....',
      '....kk....kk....',
      '................',
    ],
  },

  // Lv 5: Iron Orc (emerald-teal horned brute with bronze shoulder armor)
  5: {
    palette: {
      k: OUTLINE,
      g: '#14b8a6',
      d: '#0f766e',
      l: '#5eead4',
      a: '#b45309',
      m: '#f59e0b',
      r: '#ef4444',
      w: '#fefce8',
    },
    grid: [
      '................',
      '...kk......kk...',
      '..kwwk....kwwk..',
      '...kdkkkkkkdk...',
      '..kggggggggggk..',
      '..kglggrrggrgk..',
      '..kggggggggggk..',
      '..kggwkggkwggk..',
      '.kmaakddddkaamk.',
      'kmmakggggggkammk',
      'kaakdggggggdkaak',
      '.kk.kddddddk.kk.',
      '....kda..adk....',
      '...kddk..kddk...',
      '...kkk....kkk...',
      '................',
    ],
  },

  // Lv 6: Cinder Gargoyle (fiery winged stone fiend with glowing magma core)
  6: {
    palette: {
      k: OUTLINE,
      r: '#dc2626',
      o: '#f97316',
      y: '#facc15',
      d: '#7f1d1d',
      s: '#475569',
    },
    grid: [
      '.kk..........kk.',
      'krrk..k..k..krrk',
      'krok.krkkrk.kork',
      'krdkkrrrrrrkkdrk',
      'krddrrryyrrrddrk',
      '.kddrrrrrrrrddk.',
      '..kdrroooorddk..',
      '...krroyyorrk...',
      '..kdrroooorddk..',
      '..kdkrrrrrrkdk..',
      '...k.kddddk.k...',
      '.....kdrddk.....',
      '....kdk..kdk....',
      '...kdk....kdk...',
      '...kk......kk...',
      '................',
    ],
  },

  // Lv 7: Dark Lich (hooded indigo sorcerer with glowing arcane orb staff)
  7: {
    palette: {
      k: OUTLINE,
      p: '#6366f1',
      d: '#312e81',
      l: '#a5b4fc',
      c: '#22d3ee',
      w: '#e0f2fe',
      g: '#94a3b8',
    },
    grid: [
      '......kkkk......',
      '.....kppppk.....',
      '....kpplpppk..k.',
      '...kppkkkkppkck.',
      '...kpkkcckkpkck.',
      '...kpkkkkkkpkck.',
      '....kppddppk.kg.',
      '...kppddddppkkg.',
      '..kppdpllpdpkkg.',
      '..kppdppppdpkkg.',
      '..kdddppppddkkg.',
      '...kddppppddk.g.',
      '...kddddddddk.g.',
      '....kddkkddk..k.',
      '....kk....kk....',
      '................',
    ],
  },

  // Lv 8: Dread Wyvern (horned crimson-steel dragon with blazing crest)
  8: {
    palette: {
      k: OUTLINE,
      r: '#e11d48',
      d: '#881337',
      l: '#fda4af',
      y: '#fbbf24',
      w: '#fff1f2',
      o: '#fb923c',
    },
    grid: [
      '..k..........k..',
      '.kwk..k..k..kwk.',
      'krrk.krkkrk.krrk',
      'krlkkrryyrrkklrk',
      'krdkrrrrrrrrkdrk',
      'krddrrwrrwrrddrk',
      '.kddrrroorrrddk.',
      '..kdrrryyrrddk..',
      '..k.krrddrrk.k..',
      '....krryyrrk....',
      '...kdrryyrrdk...',
      '...kddrrrrddk...',
      '..kddkddddkddk..',
      '..kdk..kk..kdk..',
      '..kk........kk..',
      '................',
    ],
  },

  // Lv 9: Demon Lord / King Mamono (crowned obsidian-and-gold overlord)
  9: {
    palette: {
      k: OUTLINE,
      y: '#facc15',
      g: '#ca8a04',
      r: '#ef4444',
      w: '#fef08a',
      d: '#1e1b4b',
      p: '#4338ca',
      m: '#f43f5e',
    },
    grid: [
      '..k...k..k...k..',
      '..kyk.kyyk.kyk..',
      '..kyykywwykyyk..',
      '...kggggggggk...',
      '..kkddddddddkk..',
      '.kppddrddrddppk.',
      '.kppddmddmddppk.',
      '.kpddddddddddpk.',
      '..kdddywwydddk..',
      '.kgyddddddddygk.',
      'kgykppddddppkygk',
      'kdk.kppddppk.kdk',
      '.k..kddddddk..k.',
      '...kddk..kddk...',
      '...kkk....kkk...',
      '................',
    ],
  },
};

const HERO_SPEC: SpriteSpec = {
  palette: {
    k: OUTLINE,
    s: '#cbd5e1',
    w: '#f8fafc',
    d: '#475569',
    b: '#3b82f6',
    y: '#facc15',
    f: '#fde68a',
  },
  grid: [
    '......kkkk......',
    '.....kyyyyk.....',
    '....kssssssk....',
    '...ksswwwwssk...',
    '...kskffffksk...',
    '...kskfkffksk...',
    '....kssssssk..k.',
    '...kkbbbbbbkkwk.',
    '..kbsbbyybbsswk.',
    '..kbsbbbbbbsswk.',
    '..kk.kbbbbk.kyk.',
    '.....kd..dk..k..',
    '....kdk..kdk....',
    '....ksk..ksk....',
    '....kk....kk....',
    '................',
  ],
};

function renderSpriteCanvas(
  spec: SpriteSpec,
  scale = 1,
  mode: 'normal' | 'silhouette' | 'muted' = 'normal'
): HTMLCanvasElement {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < size; y++) {
    const row = spec.grid[y];
    if (!row) continue;
    for (let x = 0; x < size; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      let color = spec.palette[ch];
      if (!color) continue;

      if (mode === 'silhouette') {
        color = ch === 'k' ? '#090b10' : '#252b3b';
      } else if (mode === 'muted') {
        color = ch === 'k' ? '#12151f' : color;
      }

      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  if (mode === 'muted') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(15, 18, 24, 0.45)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  return canvas;
}

const monsterCanvasCache = new Map<string, HTMLCanvasElement>();
const monsterUrlCache = new Map<string, string>();
let heroUrlCache: string | null = null;

export function getMonsterCanvas(
  level: number,
  mode: 'normal' | 'silhouette' | 'muted' = 'normal'
): HTMLCanvasElement {
  const clamped = Math.max(1, Math.min(9, level));
  const key = `${clamped}_${mode}`;
  const existing = monsterCanvasCache.get(key);
  if (existing) return existing;

  const canvas = renderSpriteCanvas(MONSTER_SPECS[clamped], 2, mode);
  monsterCanvasCache.set(key, canvas);
  return canvas;
}

export function getMonsterSpriteUrl(
  level: number,
  mode: 'normal' | 'silhouette' | 'muted' = 'normal'
): string {
  const clamped = Math.max(1, Math.min(9, level));
  const key = `${clamped}_${mode}`;
  const existing = monsterUrlCache.get(key);
  if (existing) return existing;

  const canvas = renderSpriteCanvas(MONSTER_SPECS[clamped], 4, mode);
  const url = canvas.toDataURL('image/png');
  monsterUrlCache.set(key, url);
  return url;
}

export function getHeroSpriteUrl(): string {
  if (heroUrlCache) return heroUrlCache;
  const canvas = renderSpriteCanvas(HERO_SPEC, 4, 'normal');
  heroUrlCache = canvas.toDataURL('image/png');
  return heroUrlCache;
}
