import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getNeighborSummary } from '../game/engine';
import { getMonsterCanvas } from '../game/sprites';
import type {
  Cell,
  FloatingEffect,
  GameModeConfig,
  GamePhase,
  PlayerState,
} from '../game/types';

export interface HoveredCellInfo {
  x: number;
  y: number;
  cell: Cell;
  slainSum?: number;
  markedSum?: number;
  remaining?: number;
}

interface GameCanvasProps {
  grid: Cell[][];
  mode: GameModeConfig;
  player: PlayerState;
  phase: GamePhase;
  activeTool: 'open' | 'mark';
  activeMarkValue: number;
  effects: FloatingEffect[];
  zoomSignal: { seq: number; action: 'in' | 'out' | 'fit' };
  onOpenCell: (x: number, y: number) => void;
  onChordCell: (x: number, y: number) => void;
  onCycleMark: (x: number, y: number, reverse?: boolean) => void;
  onSetMark: (x: number, y: number, mark: number) => void;
  onHoverChange?: (info: HoveredCellInfo | null) => void;
}

const BASE_TILE = 34;
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 2.4;

function getClueColor(num: number): string {
  if (num <= 2) return '#7dd3fc'; // sky
  if (num <= 4) return '#6ee7b7'; // emerald
  if (num <= 7) return '#fde047'; // bright gold
  if (num <= 11) return '#fb923c'; // amber-orange
  if (num <= 17) return '#f87171'; // coral red
  return '#f472b6'; // high-sum magenta-rose
}

function getMarkColors(
  mark: number,
  playerLevel: number,
  modeType: 'battle' | 'search'
): { bg: string; border: string; text: string } {
  if (modeType === 'search') {
    const searchPalette: Record<number, { bg: string; border: string; text: string }> = {
      1: { bg: '#143326', border: '#4ade80', text: '#86efac' },
      2: { bg: '#261e3f', border: '#a78bfa', text: '#ddd6fe' },
      3: { bg: '#3b2112', border: '#fb923c', text: '#fed7aa' },
      4: { bg: '#1e293b', border: '#cbd5e1', text: '#f8fafc' },
      5: { bg: '#123133', border: '#2dd4bf', text: '#99f6e4' },
      6: { bg: '#3d161a', border: '#f87171', text: '#fecaca' },
      7: { bg: '#1e1f45', border: '#818cf8', text: '#c7d2fe' },
      8: { bg: '#3d1222', border: '#fb7185', text: '#fecdd3' },
      9: { bg: '#3a2d0d', border: '#facc15', text: '#fef08a' },
    };
    return searchPalette[mark] ?? { bg: '#252b3b', border: '#94a3b8', text: '#f8fafc' };
  }

  // Battle mode: immediately distinguish defeatable-for-free (safe) vs dangerous marks
  if (playerLevel >= mark) {
    return {
      bg: '#133126',
      border: '#34d399',
      text: '#a7f3d0',
    };
  }
  return {
    bg: '#381d18',
    border: '#f59e0b',
    text: '#fde68a',
  };
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  grid,
  mode,
  player,
  phase,
  activeTool,
  activeMarkValue,
  effects,
  zoomSignal,
  onOpenCell,
  onChordCell,
  onCycleMark,
  onSetMark,
  onHoverChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewport, setViewport] = useState({ width: 800, height: 500 });
  const cameraRef = useRef({ x: 0, y: 0, zoom: 1 });
  const [, setCameraTick] = useState(0);

  const hoverCellRef = useRef<{ x: number; y: number } | null>(null);
  const spaceHeldRef = useRef(false);

  // Pointer & gesture state
  const pointerStateRef = useRef<{
    isDragging: boolean;
    didDrag: boolean;
    startClientX: number;
    startClientY: number;
    startCamX: number;
    startCamY: number;
    button: number;
    longPressTimer: number | null;
    longPressFired: boolean;
    activePointers: Map<number, { x: number; y: number }>;
    pinchStartDist: number;
    pinchStartZoom: number;
    pinchMidX: number;
    pinchMidY: number;
  }>({
    isDragging: false,
    didDrag: false,
    startClientX: 0,
    startClientY: 0,
    startCamX: 0,
    startCamY: 0,
    button: 0,
    longPressTimer: null,
    longPressFired: false,
    activePointers: new Map(),
    pinchStartDist: 0,
    pinchStartZoom: 1,
    pinchMidX: 0,
    pinchMidY: 0,
  });

  const clampCamera = useCallback(
    (camX: number, camY: number, zoom: number, vpW: number, vpH: number) => {
      const boardW = mode.cols * BASE_TILE * zoom;
      const boardH = mode.rows * BASE_TILE * zoom;
      const pad = 48;

      let nx = camX;
      let ny = camY;

      if (boardW + pad * 2 <= vpW) {
        nx = (vpW - boardW) / 2;
      } else {
        const minX = vpW - boardW - pad;
        const maxX = pad;
        nx = Math.max(minX, Math.min(maxX, camX));
      }

      if (boardH + pad * 2 <= vpH) {
        ny = (vpH - boardH) / 2;
      } else {
        const minY = vpH - boardH - pad;
        const maxY = pad;
        ny = Math.max(minY, Math.min(maxY, camY));
      }

      return { x: nx, y: ny, zoom };
    },
    [mode.cols, mode.rows]
  );

  const fitBoardToViewport = useCallback(
    (vpW: number, vpH: number) => {
      if (vpW <= 0 || vpH <= 0) return;
      const margin = 28;
      const fitZoomX = (vpW - margin * 2) / (mode.cols * BASE_TILE);
      const fitZoomY = (vpH - margin * 2) / (mode.rows * BASE_TILE);
      let idealZoom = Math.min(fitZoomX, fitZoomY);

      // Keep HUGE 50x25 maps legible by default rather than shrinking to microscopic tiles
      const minReadable = mode.cols >= 50 ? 0.72 : 0.65;
      idealZoom = Math.max(minReadable, Math.min(1.35, idealZoom));

      const boardW = mode.cols * BASE_TILE * idealZoom;
      const boardH = mode.rows * BASE_TILE * idealZoom;

      const x = (vpW - boardW) / 2;
      const y = (vpH - boardH) / 2;
      cameraRef.current = clampCamera(x, y, idealZoom, vpW, vpH);
      setCameraTick((t) => t + 1);
    },
    [mode.cols, mode.rows, clampCamera]
  );

  // Track container dimensions
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      setViewport({ width: w, height: h });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Re-fit whenever mode changes or initial viewport settles
  const fittedModeRef = useRef<string | null>(null);
  useEffect(() => {
    if (viewport.width <= 0 || viewport.height <= 0) return;
    if (fittedModeRef.current !== mode.id) {
      fittedModeRef.current = mode.id;
      fitBoardToViewport(viewport.width, viewport.height);
    } else {
      const c = cameraRef.current;
      cameraRef.current = clampCamera(c.x, c.y, c.zoom, viewport.width, viewport.height);
      setCameraTick((t) => t + 1);
    }
  }, [mode.id, viewport.width, viewport.height, fitBoardToViewport, clampCamera]);

  // Handle external zoom controls
  useEffect(() => {
    if (zoomSignal.seq === 0) return;
    if (zoomSignal.action === 'fit') {
      fitBoardToViewport(viewport.width, viewport.height);
      return;
    }
    const c = cameraRef.current;
    const factor = zoomSignal.action === 'in' ? 1.22 : 1 / 1.22;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, c.zoom * factor));
    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    const wx = (cx - c.x) / c.zoom;
    const wy = (cy - c.y) / c.zoom;
    const nx = cx - wx * nextZoom;
    const ny = cy - wy * nextZoom;
    cameraRef.current = clampCamera(nx, ny, nextZoom, viewport.width, viewport.height);
    setCameraTick((t) => t + 1);
  }, [zoomSignal, viewport.width, viewport.height, fitBoardToViewport, clampCamera]);

  const screenToCell = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { x: camX, y: camY, zoom } = cameraRef.current;
      const tilePx = BASE_TILE * zoom;
      const gx = Math.floor((sx - camX) / tilePx);
      const gy = Math.floor((sy - camY) / tilePx);
      if (gx < 0 || gx >= mode.cols || gy < 0 || gy >= mode.rows) return null;
      return { x: gx, y: gy };
    },
    [mode.cols, mode.rows]
  );

  const emitHoverInfo = useCallback(
    (coord: { x: number; y: number } | null) => {
      if (!onHoverChange) return;
      if (!coord) {
        onHoverChange(null);
        return;
      }
      const cell = grid[coord.y]?.[coord.x];
      if (!cell) {
        onHoverChange(null);
        return;
      }
      if (cell.open && cell.num > 0) {
        const sum = getNeighborSummary(grid, coord.x, coord.y);
        onHoverChange({
          x: coord.x,
          y: coord.y,
          cell,
          slainSum: sum.slainSum,
          markedSum: sum.markedSum,
          remaining: sum.remaining,
        });
      } else {
        onHoverChange({ x: coord.x, y: coord.y, cell });
      }
    },
    [grid, onHoverChange]
  );

  // Refresh hovered cell info when grid updates
  useEffect(() => {
    emitHoverInfo(hoverCellRef.current);
  }, [grid, emitHoverInfo]);

  // Keyboard shortcuts: 0-9 quick mark hovered closed cell, Space to pan, +/- to zoom
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space') {
        spaceHeldRef.current = true;
      }

      if (phase === 'ready' || phase === 'playing') {
        if (e.key >= '0' && e.key <= '9') {
          const hovered = hoverCellRef.current;
          if (!hovered) return;
          const cell = grid[hovered.y]?.[hovered.x];
          if (!cell || cell.open) return;
          const num = parseInt(e.key, 10);
          if (num <= mode.monsters.length) {
            e.preventDefault();
            const nextMark = cell.mark === num ? 0 : num;
            onSetMark(hovered.x, hovered.y, nextMark);
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [grid, mode.monsters.length, onSetMark, phase]);

  // Mouse wheel zoom toward cursor
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const c = cameraRef.current;
      const delta = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, c.zoom * delta));

      const wx = (sx - c.x) / c.zoom;
      const wy = (sy - c.y) / c.zoom;
      const nx = sx - wx * nextZoom;
      const ny = sy - wy * nextZoom;
      cameraRef.current = clampCamera(nx, ny, nextZoom, viewport.width, viewport.height);
      setCameraTick((t) => t + 1);
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [viewport.width, viewport.height, clampCamera]);

  // Pointer handlers (unified mouse + touch drag + pinch zoom + long press mark)
  const clearLongPress = () => {
    const ps = pointerStateRef.current;
    if (ps.longPressTimer !== null) {
      window.clearTimeout(ps.longPressTimer);
      ps.longPressTimer = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    const ps = pointerStateRef.current;
    ps.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (ps.activePointers.size === 2) {
      clearLongPress();
      const pts = Array.from(ps.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = canvas.getBoundingClientRect();
      ps.pinchStartDist = Math.max(10, dist);
      ps.pinchStartZoom = cameraRef.current.zoom;
      ps.pinchMidX = (pts[0].x + pts[1].x) / 2 - rect.left;
      ps.pinchMidY = (pts[0].y + pts[1].y) / 2 - rect.top;
      ps.startCamX = cameraRef.current.x;
      ps.startCamY = cameraRef.current.y;
      ps.didDrag = true;
      return;
    }

    ps.isDragging = true;
    ps.didDrag = false;
    ps.longPressFired = false;
    ps.button = e.button;
    ps.startClientX = e.clientX;
    ps.startClientY = e.clientY;
    ps.startCamX = cameraRef.current.x;
    ps.startCamY = cameraRef.current.y;

    // Touch long-press to cycle mark on a closed tile
    if (e.pointerType === 'touch' && (phase === 'ready' || phase === 'playing')) {
      const coord = screenToCell(e.clientX, e.clientY);
      if (coord) {
        clearLongPress();
        ps.longPressTimer = window.setTimeout(() => {
          ps.longPressFired = true;
          ps.didDrag = true;
          onCycleMark(coord.x, coord.y, false);
        }, 380);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ps = pointerStateRef.current;

    // Update hover coordinate on mouse move
    if (e.pointerType === 'mouse') {
      const coord = screenToCell(e.clientX, e.clientY);
      const prev = hoverCellRef.current;
      if (coord?.x !== prev?.x || coord?.y !== prev?.y) {
        hoverCellRef.current = coord;
        emitHoverInfo(coord);
        setCameraTick((t) => t + 1);
      }
    }

    if (!ps.activePointers.has(e.pointerId)) return;
    ps.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Pinch zoom
    if (ps.activePointers.size === 2) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const pts = Array.from(ps.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = dist / ps.pinchStartDist;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, ps.pinchStartZoom * scale));

      const wx = (ps.pinchMidX - ps.startCamX) / ps.pinchStartZoom;
      const wy = (ps.pinchMidY - ps.startCamY) / ps.pinchStartZoom;
      const rect = canvas.getBoundingClientRect();
      const curMidX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const curMidY = (pts[0].y + pts[1].y) / 2 - rect.top;

      cameraRef.current = clampCamera(
        curMidX - wx * nextZoom,
        curMidY - wy * nextZoom,
        nextZoom,
        viewport.width,
        viewport.height
      );
      setCameraTick((t) => t + 1);
      return;
    }

    if (!ps.isDragging) return;
    const dx = e.clientX - ps.startClientX;
    const dy = e.clientY - ps.startClientY;
    const threshold = e.pointerType === 'touch' ? 9 : 6;

    const allowPan =
      e.pointerType === 'touch' ||
      ps.button === 1 ||
      (ps.button === 0 && spaceHeldRef.current) ||
      (ps.button === 0 && (mode.cols * BASE_TILE * cameraRef.current.zoom > viewport.width || mode.rows * BASE_TILE * cameraRef.current.zoom > viewport.height));

    if (allowPan && (Math.abs(dx) > threshold || Math.abs(dy) > threshold)) {
      ps.didDrag = true;
      clearLongPress();
      cameraRef.current = clampCamera(
        ps.startCamX + dx,
        ps.startCamY + dy,
        cameraRef.current.zoom,
        viewport.width,
        viewport.height
      );
      setCameraTick((t) => t + 1);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ps = pointerStateRef.current;
    clearLongPress();
    ps.activePointers.delete(e.pointerId);

    if (ps.activePointers.size > 0) {
      return;
    }

    const wasDrag = ps.didDrag || ps.longPressFired;
    const btn = ps.button;
    ps.isDragging = false;
    ps.didDrag = false;
    ps.longPressFired = false;

    if (wasDrag) return;
    if (phase !== 'ready' && phase !== 'playing') return;

    const coord = screenToCell(e.clientX, e.clientY);
    if (!coord) return;
    const cell = grid[coord.y]?.[coord.x];
    if (!cell) return;

    if (btn === 2) {
      // Right-click cycles mark
      if (!cell.open) {
        onCycleMark(coord.x, coord.y, e.shiftKey);
      }
      return;
    }

    if (btn === 0) {
      if (cell.open) {
        onChordCell(coord.x, coord.y);
      } else if (activeTool === 'mark') {
        const nextMark = cell.mark === activeMarkValue ? 0 : activeMarkValue;
        onSetMark(coord.x, coord.y, nextMark);
      } else {
        onOpenCell(coord.x, coord.y);
      }
    }
  };

  const handlePointerLeave = () => {
    hoverCellRef.current = null;
    emitHoverInfo(null);
    setCameraTick((t) => t + 1);
  };

  // Main Canvas draw pass (with smooth rAF loop while floating combat effects animate)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId: number | null = null;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.floor(viewport.width * dpr);
      const targetH = Math.floor(viewport.height * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      // Dungeon arena background
      ctx.fillStyle = '#0d1017';
      ctx.fillRect(0, 0, viewport.width, viewport.height);

      const { x: camX, y: camY, zoom } = cameraRef.current;
      const tilePx = BASE_TILE * zoom;
      const boardW = mode.cols * tilePx;
      const boardH = mode.rows * tilePx;

      // Subtle outer dungeon frame around the grid
      ctx.fillStyle = '#141823';
      ctx.fillRect(camX - 4, camY - 4, boardW + 8, boardH + 8);
      ctx.strokeStyle = '#333b50';
      ctx.lineWidth = 2;
      ctx.strokeRect(camX - 4, camY - 4, boardW + 8, boardH + 8);

      // Visible tile bounds culling for silky 60fps even on 50x25 HUGE boards
      const startCol = Math.max(0, Math.floor(-camX / tilePx) - 1);
      const endCol = Math.min(mode.cols - 1, Math.ceil((viewport.width - camX) / tilePx) + 1);
      const startRow = Math.max(0, Math.floor(-camY / tilePx) - 1);
      const endRow = Math.min(mode.rows - 1, Math.ceil((viewport.height - camY) / tilePx) + 1);

      const hovered = hoverCellRef.current;
      const hoveredCell = hovered ? grid[hovered.y]?.[hovered.x] : null;
      const highlight3x3 = Boolean(hoveredCell && hoveredCell.open && hoveredCell.num > 0);

      const bevel = Math.max(1.5, Math.min(3.5, tilePx * 0.09));
      const numFontPx = Math.max(10, Math.round(tilePx * 0.48));
      const markFontPx = Math.max(10, Math.round(tilePx * 0.48));

      for (let y = startRow; y <= endRow; y++) {
        const row = grid[y];
        if (!row) continue;
        for (let x = startCol; x <= endCol; x++) {
          const cell = row[x];
          const px = Math.floor(camX + x * tilePx);
          const py = Math.floor(camY + y * tilePx);
          const sz = Math.ceil(tilePx);

          if (!cell.open) {
            // Unopened carved dungeon stone tile
            const isHover = hovered?.x === x && hovered?.y === y;
            const inFocus3x3 =
              highlight3x3 &&
              hovered &&
              Math.abs(x - hovered.x) <= 1 &&
              Math.abs(y - hovered.y) <= 1;

            ctx.fillStyle = isHover
              ? '#394259'
              : inFocus3x3
                ? '#333b50'
                : (x + y) % 2 === 0
                  ? '#2a3142'
                  : '#272e3e';
            ctx.fillRect(px, py, sz, sz);

            // Top/left pixel bevel highlight
            ctx.fillStyle = isHover ? '#586585' : '#404a63';
            ctx.fillRect(px, py, sz, bevel);
            ctx.fillRect(px, py, bevel, sz);

            // Bottom/right pixel bevel shadow
            ctx.fillStyle = '#171b26';
            ctx.fillRect(px, py + sz - bevel, sz, bevel);
            ctx.fillRect(px + sz - bevel, py, bevel, sz);

            // Subtle border
            ctx.strokeStyle = '#11141d';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, sz - 1, sz - 1);

            // User mark (1..9)
            if (cell.mark > 0) {
              const colors = getMarkColors(cell.mark, player.level, mode.type);
              const inset = Math.max(3, Math.floor(tilePx * 0.14));
              ctx.fillStyle = colors.bg;
              ctx.fillRect(px + inset, py + inset, sz - inset * 2, sz - inset * 2);
              ctx.strokeStyle = colors.border;
              ctx.lineWidth = Math.max(1.2, zoom * 1.4);
              ctx.strokeRect(
                px + inset + 0.5,
                py + inset + 0.5,
                sz - inset * 2 - 1,
                sz - inset * 2 - 1
              );

              ctx.fillStyle = colors.text;
              ctx.font = `700 ${markFontPx}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(cell.mark), px + sz / 2, py + sz / 2 + 1);
            }
          } else {
            // Opened dungeon floor tile
            const isAlt = (x + y) % 2 === 0;
            if (cell.fatal) {
              ctx.fillStyle = '#5c1820';
            } else if (cell.level > 0 && cell.alive) {
              // Revealed unslain monster on game over / clear
              ctx.fillStyle = '#1f2333';
            } else {
              ctx.fillStyle = isAlt ? '#151923' : '#181c27';
            }
            ctx.fillRect(px, py, sz, sz);

            ctx.strokeStyle = cell.fatal ? '#ef4444' : '#212737';
            ctx.lineWidth = cell.fatal ? 2 : 1;
            ctx.strokeRect(px + 0.5, py + 0.5, sz - 1, sz - 1);

            // If this tile holds a revealed living monster (Game Over / Clear)
            if (cell.level > 0 && cell.alive) {
              const sprite = getMonsterCanvas(cell.level, 'normal');
              const pad = Math.max(2, Math.floor(sz * 0.09));
              ctx.drawImage(sprite, px + pad, py + pad, sz - pad * 2, sz - pad * 2);

              // Small level pip in bottom-right corner
              if (sz >= 22) {
                const badgeSize = Math.max(10, Math.floor(sz * 0.34));
                ctx.fillStyle = 'rgba(11, 14, 20, 0.85)';
                ctx.fillRect(px + sz - badgeSize - 1, py + sz - badgeSize - 1, badgeSize, badgeSize);
                ctx.fillStyle = '#fde047';
                ctx.font = `700 ${Math.max(8, Math.floor(badgeSize * 0.82))}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(
                  String(cell.level),
                  px + sz - badgeSize / 2 - 1,
                  py + sz - badgeSize / 2
                );
              }

              // On game over / search end, indicate mark accuracy
              if (cell.mark > 0) {
                const correct = cell.mark === cell.level;
                ctx.fillStyle = correct ? '#22c55e' : '#ef4444';
                ctx.fillRect(px + 2, py + 2, Math.max(5, sz * 0.2), Math.max(5, sz * 0.2));
              }
            } else {
              // Empty floor or slain monster floor
              if (cell.slain && sz >= 20) {
                // Subtle corner tag showing the level of the monster slain here (huge logic aid!)
                const tagFont = Math.max(8, Math.floor(sz * 0.27));
                ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
                ctx.font = `700 ${tagFont}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'right';
                ctx.textBaseline = 'top';
                ctx.fillText(`×${cell.level}`, px + sz - 3, py + 2);
              }

              // Wrong mark placed on an empty cell (shown on Game Over)
              if (phase === 'gameover' && cell.mark > 0) {
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(px + 6, py + 6);
                ctx.lineTo(px + sz - 6, py + sz - 6);
                ctx.moveTo(px + sz - 6, py + 6);
                ctx.lineTo(px + 6, py + sz - 6);
                ctx.stroke();
              }

              // Clue sum number
              if (cell.num > 0) {
                const summary = getNeighborSummary(grid, x, y);
                const satisfied = summary.remaining === 0 && summary.closedUnmarked.length === 0;
                const chordReady = summary.remaining === 0 && summary.closedUnmarked.length > 0;

                ctx.save();
                if (satisfied) {
                  ctx.globalAlpha = 0.38;
                }
                ctx.fillStyle = chordReady ? '#ffffff' : getClueColor(cell.num);
                ctx.font = `700 ${numFontPx}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(cell.num), px + sz / 2, py + sz / 2 + 1);
                ctx.restore();
              }
            }
          }
        }
      }

      // Crisp 3x3 neighborhood focus outline when hovering an open clue
      if (highlight3x3 && hovered) {
        const x0 = Math.max(0, hovered.x - 1);
        const y0 = Math.max(0, hovered.y - 1);
        const x1 = Math.min(mode.cols - 1, hovered.x + 1);
        const y1 = Math.min(mode.rows - 1, hovered.y + 1);
        ctx.strokeStyle = 'rgba(229, 169, 59, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(
          camX + x0 * tilePx + 1,
          camY + y0 * tilePx + 1,
          (x1 - x0 + 1) * tilePx - 2,
          (y1 - y0 + 1) * tilePx - 2
        );
      }

      // Hover cell crisp reticle
      if (hovered && (phase === 'ready' || phase === 'playing')) {
        const hx = Math.floor(camX + hovered.x * tilePx);
        const hy = Math.floor(camY + hovered.y * tilePx);
        const targetCell = grid[hovered.y]?.[hovered.x];
        const isDangerMark =
          mode.type === 'battle' &&
          targetCell &&
          !targetCell.open &&
          targetCell.mark > player.level;
        ctx.strokeStyle = isDangerMark ? '#ef4444' : '#e5a93b';
        ctx.lineWidth = 2;
        ctx.strokeRect(hx + 1, hy + 1, Math.ceil(tilePx) - 2, Math.ceil(tilePx) - 2);
      }

      // Floating combat / level-up particles
      const now = performance.now();
      let hasActiveEffects = false;

      for (const eff of effects) {
        const age = now - eff.createdAt;
        const duration = eff.kind === 'levelup' ? 1100 : 750;
        if (age >= duration) continue;
        hasActiveEffects = true;

        const progress = age / duration;
        const alpha = 1 - Math.pow(progress, 1.8);
        const ex = camX + (eff.x + 0.5) * tilePx;
        const ey = camY + (eff.y + 0.3) * tilePx - progress * (tilePx * 1.15);

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);

        // Quick crisp sword slash flash on EXP gain
        if (eff.kind === 'exp' && age < 180) {
          const slashAlpha = 1 - age / 180;
          ctx.globalAlpha = slashAlpha;
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.5;
          const cx = camX + (eff.x + 0.5) * tilePx;
          const cy = camY + (eff.y + 0.5) * tilePx;
          const r = tilePx * 0.42;
          ctx.beginPath();
          ctx.moveTo(cx - r, cy - r);
          ctx.lineTo(cx + r, cy + r);
          ctx.stroke();
          ctx.globalAlpha = Math.max(0, alpha);
        }

        const fontSize = Math.max(
          11,
          Math.round((eff.kind === 'levelup' ? 16 : 13) * Math.max(0.85, zoom))
        );
        ctx.font = `700 ${fontSize}px "Silkscreen", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = '#090b10';
        ctx.fillText(eff.text, ex + 1.5, ey + 1.5);
        ctx.fillStyle = eff.color;
        ctx.fillText(eff.text, ex, ey);
        ctx.restore();
      }

      ctx.restore();

      if (hasActiveEffects) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [grid, mode, player.level, phase, viewport, effects, activeTool, activeMarkValue]);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 w-full h-full overflow-hidden select-none touch-none bg-[#0d1017]"
    >
      <canvas
        ref={canvasRef}
        style={{ width: viewport.width, height: viewport.height }}
        className={`block w-full h-full ${
          activeTool === 'mark' ? 'cursor-cell' : 'cursor-pointer'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  );
};
