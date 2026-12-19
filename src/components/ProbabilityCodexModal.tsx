import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, Play, X } from 'lucide-react';
import { gameApi } from '../api';
import { SimulationResponse } from '../types';

interface ProbabilityCodexModalProps {
  onClose: () => void;
}

export const ProbabilityCodexModal: React.FC<ProbabilityCodexModalProps> = ({
  onClose,
}) => {
  const [doors, setDoors] = useState(3);
  const [reveals, setReveals] = useState(1);
  const [simResult, setSimResult] = useState<SimulationResponse | null>(null);
  const [running, setRunning] = useState(false);

  const handleRunSim = async () => {
    setRunning(true);
    try {
      const res = await gameApi.simulate(doors, Math.min(reveals, doors - 2), 6000);
      setSimResult(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="sanctum-slab ornate-corners stone-grain w-full max-w-xl p-6 sm:p-7"
      >
        <div className="flex items-center justify-between border-b bronze-hairline pb-3">
          <div className="flex items-center gap-2.5">
            <Compass className="w-4 h-4 text-[#d4af6a]" />
            <h3 className="font-display text-lg tracking-wide text-[#f3dfa8]">
              Treatise of the Astrolabe — Empirical Proof
            </h3>
          </div>
          <button
            onClick={onClose}
            className="border border-[#4a4138] bg-[#0e0c0b] p-1.5 text-[#a89f8d] hover:text-[#f3dfa8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 font-lore text-base text-[#c8beac] leading-relaxed">
          Test the Sanctum’s probability engine across thousands of live trials. With{' '}
          <strong className="text-[#f3dfa8]">N</strong> sealed arches and{' '}
          <strong className="text-[#f3dfa8]">k</strong> barren doors knowingly unsealed by the
          Ghost, holding your initial seal yields <code className="font-mono text-xs text-[#d4af6a]">1/N</code>,
          whereas forsaking it yields{' '}
          <code className="font-mono text-xs text-[#f3dfa8]">(N - 1) / [N · (N - 1 - k)]</code>.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-4 sanctum-inset p-4">
          <label className="block font-display text-xs uppercase tracking-wider text-[#a89f8d]">
            Sealed Arches (N): <strong className="text-[#f3dfa8]">{doors}</strong>
            <input
              type="range"
              min={3}
              max={8}
              value={doors}
              onChange={(e) => {
                const n = Number(e.target.value);
                setDoors(n);
                if (reveals > n - 2) setReveals(n - 2);
              }}
              className="mt-2 w-full accent-[#b8935e]"
            />
          </label>
          <label className="block font-display text-xs uppercase tracking-wider text-[#a89f8d]">
            Unsealed Voids (k): <strong className="text-[#f3dfa8]">{reveals}</strong>
            <input
              type="range"
              min={1}
              max={Math.max(1, doors - 2)}
              value={reveals}
              onChange={(e) => setReveals(Number(e.target.value))}
              className="mt-2 w-full accent-[#b8935e]"
            />
          </label>
        </div>

        <button
          disabled={running}
          onClick={handleRunSim}
          className="mt-4 inline-flex items-center gap-2 border border-[#b8935e] bg-[#241c12] hover:bg-[#332718] px-5 py-2 font-display text-xs uppercase tracking-[0.18em] text-[#f3dfa8] transition"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? 'Casting 6,000 Trials…' : 'Cast 6,000 Sanctum Trials'}
        </button>

        {simResult && (
          <div className="mt-5 grid grid-cols-2 gap-3 font-mono text-xs">
            <div className="sanctum-inset p-3.5">
              <div className="font-display tracking-wider text-[#a89f8d]">HOLD VOW (STAY)</div>
              <div className="mt-1 text-xl text-[#d4af6a]">
                {(simResult.stay_win_rate * 100).toFixed(1)}%
              </div>
              <div className="text-[11px] text-[#7d7466]">
                Exact Theory: {(simResult.theoretical_stay * 100).toFixed(1)}%
              </div>
            </div>
            <div className="sanctum-inset p-3.5 border-[#b8935e]/50">
              <div className="font-display tracking-wider text-[#eed6a1]">FORSAKE (SWITCH)</div>
              <div className="mt-1 text-xl text-[#f3dfa8]">
                {(simResult.switch_win_rate * 100).toFixed(1)}%
              </div>
              <div className="text-[11px] text-[#a89f8d]">
                Exact Theory: {(simResult.theoretical_switch * 100).toFixed(1)}%
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
