import React from 'react';
import { X } from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#090b10]/80"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border-2 border-[#39435c] bg-[#151a25] p-6 shadow-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#272f42]">
          <h2 className="font-[family-name:var(--font-pixel)] text-base text-amber-300">
            Field Guide
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Help"
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <div>
            <h3 className="font-semibold text-slate-100">1. Sum Clues</h3>
            <p className="mt-1">
              Each revealed floor tile displays the <strong className="text-amber-300">sum of levels</strong> of all 8 neighboring monsters—not the count of monsters. For example, a <span className="font-mono text-amber-300 font-bold">4</span> could be a single Lv 4 Skull Knight, two Lv 2 Bats, or a Lv 1 Slime plus a Lv 3 Imp.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100">2. Deterministic Combat & EXP</h3>
            <p className="mt-1">
              When you click a monster, you strike first for your <strong className="text-slate-100">LV</strong> damage. If <span className="font-mono text-emerald-300">Player LV ≥ Monster LV</span>, you win in one hit and take <strong>0 damage</strong>. Stronger monsters counter-attack for their level every turn they survive. Defeating a monster grants <span className="font-mono text-amber-300">2^(Lv-1)</span> EXP, and leveling up restores HP to full.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100">3. Slain Markers & Smart Chording</h3>
            <p className="mt-1">
              Clue numbers stay fixed to the original dungeon layout. Defeated monster tiles display a subtle corner tag (e.g. <span className="font-mono text-slate-200">×2</span>) so you can always recount sums. When the sum of slain and marked neighbors equals a tile&apos;s clue, click the clue tile to open all remaining unmarked neighbors automatically.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100">4. Marking & Navigation</h3>
            <p className="mt-1">
              Right-click any closed tile to cycle marks (Shift + Right-click reverses), hover and press keys <span className="font-mono text-slate-100">0–9</span>, or click any monster in the bottom radar to stamp its level. On 50×25 HUGE maps, drag to pan and scroll or pinch to zoom.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-slate-100">5. Search (BLIND) Modes</h3>
            <p className="mt-1">
              In BLIND and HUGE × BLIND, you start at LV 0 with 1 HP and cannot fight. Use logic alone to mark every hidden monster with its exact level. The bottom radar counts down remaining unmarked monsters for each level.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-amber-400 text-[#0f1218] hover:bg-amber-300 transition-colors"
          >
            Back to Dungeon
          </button>
        </div>
      </div>
    </div>
  );
};
