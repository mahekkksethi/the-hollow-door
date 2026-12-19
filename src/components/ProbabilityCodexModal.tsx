import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Play, X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0d0c16] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-purple-400" />
            <h3 className="font-display text-lg text-slate-100">
              Codex of the Hollow — Live Monte Carlo Simulator
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-300 leading-relaxed">
          Verify the backend probability engine empirically across thousands of simulated rounds.
          In an informed Monty Hall trial with <strong>N</strong> doors and{' '}
          <strong>k</strong> revealed empty thresholds, Staying wins{' '}
          <code>1/N</code> while Switching wins{' '}
          <code>(N - 1) / [N · (N - 1 - k)]</code>.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <label className="block text-xs text-slate-400">
            Total Doors (N): <strong className="text-white">{doors}</strong>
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
              className="mt-1 w-full accent-purple-500"
            />
          </label>
          <label className="block text-xs text-slate-400">
            Host Reveals (k): <strong className="text-white">{reveals}</strong>
            <input
              type="range"
              min={1}
              max={Math.max(1, doors - 2)}
              value={reveals}
              onChange={(e) => setReveals(Number(e.target.value))}
              className="mt-1 w-full accent-purple-500"
            />
          </label>
        </div>

        <button
          disabled={running}
          onClick={handleRunSim}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-purple-700 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-purple-600 transition"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? 'Simulating 6,000 Trials...' : 'Run 6,000 Backend Trials'}
        </button>

        {simResult && (
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs">
            <div className="rounded-lg border border-amber-900/40 bg-amber-950/20 p-3">
              <div className="text-amber-300 font-semibold">STAY STRATEGY</div>
              <div className="mt-1 text-lg text-white">
                {(simResult.stay_win_rate * 100).toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-400">
                Theory: {(simResult.theoretical_stay * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-emerald-900/40 bg-emerald-950/20 p-3">
              <div className="text-emerald-300 font-semibold">SWITCH STRATEGY</div>
              <div className="mt-1 text-lg text-white">
                {(simResult.switch_win_rate * 100).toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-400">
                Theory: {(simResult.theoretical_switch * 100).toFixed(1)}%
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
