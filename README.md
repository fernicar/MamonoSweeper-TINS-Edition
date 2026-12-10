# MAMONO SWEEPER (TINS Edition)

![Mamono Sweeper Main Menu](./public/mainmenu.png)

[Watch on YouTube](https://youtu.be/YJMZACyR9Jg)

## Description

Mamono Sweeper (Monster Sweeper) is a logic puzzle RPG hybrid that reinvents the classic Minesweeper formula. Instead of avoiding mines, the player hunts "Mamono" (Monsters) hidden in the grid. 

The core twist is that clues do not represent the *number* of adjacent mines, but the **sum of the levels** of adjacent monsters. Players must use logic to determine the level of hidden monsters, engage them in combat based on their own RPG stats (HP, Level, EXP), and clear the board to win.

## Functionality

### Core Gameplay Loop

1.  **Exploration**: The player clicks tiles on a grid to reveal them.
    *   **Empty Tile**: Reveals the sum of levels of all 8 surrounding monsters.
    *   **Monster Tile**: Initiates combat.
2.  **Combat**:
    *   Combat is deterministic based on **Player Level** vs **Monster Level**.
    *   **Mechanic**: Turn-based attrition where the **Player strikes first**.
    *   **Damage Formula**:
        *   Player Attack = Player Level.
        *   Monster Attack = Monster Level.
        *   Monster HP = Monster Level.
        *   If `Player Level >= Monster Level`: The player defeats the monster in one hit (taking 0 damage).
        *   If `Player Level < Monster Level`: The player takes damage for every turn the monster survives.
    *   **Victory**: The monster is removed from the board. The player gains **EXP**.
    *   **Defeat**: If Player HP reaches 0, the game ends (Game Over).
3.  **Progression**:
    *   Gaining EXP allows the player to Level Up.
    *   Leveling up increases Attack power, allowing the player to defeat higher-level monsters safely.
    *   **EXP Formula**: `2^(MonsterLevel - 1)`.
    *   **Level Up Effect**: HP is fully restored (or calculated based on new level max) and a visual flash occurs.
4.  **Marking**:
    *   Players can right-click (or long-press) to cycle marks on a tile.
    *   Marks are numbers `0` through `9` (representing the suspected level of the monster).
    *   Marking is for player reference and does not affect the game state directly, though `Search` mode tracks remaining counts based on marks.

### Game Modes

The application must support the following difficulty configurations:

| Mode | Grid Size | Player Start | Monster Distribution (Lv1...Lv9) | Type |
| :--- | :--- | :--- | :--- | :--- |
| **EASY** | 16x16 | HP:10, Lv:1 | [10, 8, 6, 4, 2] | Battle |
| **NORMAL** | 30x16 | HP:10, Lv:1 | [33, 27, 20, 13, 6] | Battle |
| **EXTREME** | 30x16 | HP:10, Lv:1 | [25, 25, 25, 25, 25] | Battle |
| **BLIND** | 30x16 | HP:1, Lv:0 | [33, 27, 20, 13, 6] | Search |
| **HUGE** | 50x25 | HP:30, Lv:1 | [52, 46, 40, 36, 30, 24, 18, 13, 1] | Battle |
| **HUGE x EXTREME** | 50x25 | HP:10, Lv:1 | [36, 36, 36, 36, 36, 36, 36, 36, 36] | Battle |
| **HUGE x BLIND** | 50x25 | HP:1, Lv:0 | [52, 46, 40, 36, 30, 24, 18, 13, 1] | Search |

*Note: In **BLIND** and **HUGE x BLIND** modes, the player starts at Level 0 with 1 HP. They cannot fight and must rely purely on logic to mark all monsters.*

## User Interface

### Title Screen
- **Logo**: "MAMONO" and "SWEEPER" rendered in large pixel font.
- **Visuals**: Decorative monsters and blocks framing the menu.
- **Menu**: List of Game Modes as selectable buttons.
- **Sound**: Sound Toggle button (speaker icon).

### Game HUD & Board
**Top Bar (Status):**
- **HP**: Current Player Life (pad 2 digits).
- **LV**: Current Player Level (pad 2 digits).
- **EX**: Current EXP (pad 4 digits).
- **NE**: Next EXP required for level up (pad 4 digits).
- **T**: Timer in seconds (pad 4 digits).

**Grid Area:**
- Pixel art tiles representing the dungeon floor.

**Bottom Bar (Radar):**
- Displays a horizontal list of monster levels (Lv1 to Max).
- Shows the count of remaining monsters for each level (e.g., "x05").
- Reveals the monster sprite only when the player's level is high enough to defeat it safely? (Or simply lists them).

### Interaction & Controls
- **Mouse**: 
  - Left-click: Open Tile / Attack.
  - Right-click: Cycle Marks (0-9).
  - Hover effects on grid cells.
- **Touch**:
  - Tap: Open Tile.
  - Drag: Pan the camera (essential for HUGE modes).
  - Pinch: Zoom in/out (essential for mobile).
- **Desktop Extras**: Supports keyboard shortcuts (number keys) to quick-mark tiles.

### Game Over / Clear
- **Game Over**: When Player HP hits 0. Screen darkens, "GAME OVER" text appears, and reveals all remaining monsters.
- **Clear**: When all monsters are revealed/defeated. "CONGRATULATIONS" screen appears with a "Tweet" button.

## Technical Implementation

### Architecture
The application uses **PixiJS (v7+)** for 2D WebGL rendering and is structured into five distinct modules:

1.  **Game Core (`game-core.ts`)**: Handles PixiJS initialization, global state (`window.SaveData`), input polling, and the main tick loop. Includes a custom text renderer using a bitmap font.
2.  **Game Audio (`game-audio.ts`)**: Implements an `MMLEngine` using Web Audio API for chiptune music and SFX.
3.  **Game Models (`game-models.ts`)**: Contains logic for `Cell`, `Player`, and `MapManager` (grid generation and flood fill).
4.  **Game Data (`game-data.ts`)**: Stores static configuration, Base64 spritesheets, and frequency maps.
5.  **Game App (`game-app.ts`)**: The entry point (`bootGame`) managing state transitions (Title -> Game -> Result).

### Data Structures

#### Cell
```javascript
{
  x: number,
  y: number,
  level: number, // 0 = Empty, 1-9 = Monster Level
  num: number,   // Sum of neighbor levels
  open: boolean, // Is revealed?
  mark: number,  // 0 = No mark, 1-9 = User guessed level
  alive: boolean // Is monster still alive?
}
```

#### Player
```javascript
{
  life: number,
  level: number,
  ex: number,     // Current Experience
  exp_array: []   // Experience thresholds for leveling up
}
```

### Algorithms & Logic

#### Map Generation (Safe Start)
1. Initialize grid.
2. Accept the first click coordinates (`safeX`, `safeY`).
3. Randomly place monsters based on Mode config, ensuring no monster is at (`safeX`, `safeY`).
4. **Neighbor Calculation**: `num` is calculated by checking 8 neighbors and summing their `level`.

#### Combat Interaction Logic
```javascript
function handleCombat(enemy, player) {
  let pLife = player.life;
  let eLife = enemy.level;
  
  while (pLife > 0 && eLife > 0) {
    // Player hits first
    eLife -= player.level;
    if (eLife <= 0) return { victory: true };
    
    // Enemy counter-attacks
    pLife -= enemy.level;
    if (pLife <= 0) return { victory: false };
  }
}
```

#### Audio Engine (MML)
The `MMLEngine` parses strings to play retro-style chiptune music:
- **Channels**: Music (Square Wave) and Noise (White Noise for percussion).
- **Notation**: `CDEFGAB` (Notes), `+`/`-` (Sharps/Flats), `R` (Rest), `L` (Length), `O` (Octave), `T` (Tempo), `V` (Volume), `N` (Noise frequency).
- **Frequencies**: Standard Equal Temperament (A4 = 440Hz).

## Assets & Visual Style

### Visuals
- **Pixel Art**: Rendered with `PIXI.SCALE_MODES.NEAREST` for crispness.
- **Optimization**: Uses `PIXI.RenderTexture` for the map to draw static tiles once.
- **Embedded Data (Base64 PNG)**: 
  - `DATA_SPRITESHEET_CHIP` / `SheetChip`: Map tiles, Monsters (1-9), UI frames.
  - `DATA_SPRITESHEET_ALPHA` / `SheetAlpha`: Pixel font (alphanumeric + symbols).
  - `DATA_SPRITESHEET_MARK` / `SheetMark`: Marking icons (flags/numbers).

### Music Tracks
- **Title**: Upbeat chiptune loop.
- **Game Clear**: Victory jingle.
- **Game Over**: Sad jingle.
- **Level Up**: Short fanfare.