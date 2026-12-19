import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Shuffle, ShieldAlert, CheckCircle2, Eye, HelpCircle, Handshake, ArrowRight, X } from 'lucide-react';
import { GhostMode, PublicDoorState, PublicGameSession } from '../types';
import { sfx } from '../audio';

interface EncounterModalProps {
  session: PublicGameSession;
  busy: boolean;
  onClose: () => void;
  onPickInitial: (doorId: string) => void;
  onResolveFinal: (doorId: string) => void;
  onNextLevel: () => void;
  onOpenGhostMode: (mode: GhostMode) => void;
}

export const EncounterModal: React.FC<EncounterModalProps> = ({
  session,
  busy,
  onClose,
  onPickInitial,
  onResolveFinal,
  onNextLevel,
  onOpenGhostMode,
}) => {
  const [displayedDoors, setDisplayedDoors] = useState<PublicDoorState[]>(session.doors);
  const [shufflingAnim, setShufflingAnim] = useState(false);
  const [showMathHint, setShowMathHint] = useState(false);

  // Animate step-by-step door swaps when Moving Doors shuffle!
  useEffect(() => {
    setDisplayedDoors(session.doors);
    if (
      session.phase === 'decide_stay_switch' &&
      session.shuffle_history.length > 0
    ) {
      setShufflingAnim(true);
      sfx.playDoorStone();
      const timer = setTimeout(() => setShufflingAnim(false), 1100);
      return () => clearTimeout(timer);
    }
  }, [session.doors, session.phase, session.shuffle_history.length]);

  const initialDoor = session.doors.find((d) => d.door_id === session.initial_door_id);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="relative w-full max-w-4xl rounded-2xl border border-purple-900/50 bg-[#0d0c16]/95 p-6 shadow-[0_0_80px_rgba(124,58,237,0.22)] max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-purple-400 font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{session.level.name}</span>
              {session.level.shuffles_doors && (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-950/90 border border-purple-700/60 px-2.5 py-0.5 text-[10px] text-purple-200">
                  <Shuffle className="w-3 h-3" /> Moving Doors
                </span>
              )}
            </div>
            <h2 className="mt-1 font-display text-2xl text-slate-100">
              {session.phase === 'pick_initial' && 'Claim Your First Threshold'}
              {session.phase === 'decide_stay_switch' && 'The Veil Parts — Stay or Switch?'}
              {session.phase === 'resolved' && 'Threshold Unsealed'}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-slate-600 hover:text-slate-200 transition"
            title="Return to Corridor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ghost Narration Strip */}
        <div className="mt-4 rounded-xl border border-purple-900/40 bg-gradient-to-r from-purple-950/35 via-[#131122] to-slate-950/60 p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <p className="font-lore text-lg italic text-purple-100/95 leading-snug">
              “{session.ghost_line}”
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onOpenGhostMode('whisper')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-purple-800/60 bg-purple-950/50 px-3 py-1.5 text-xs font-medium text-purple-200 hover:bg-purple-900/60 transition"
              >
                <Eye className="w-3.5 h-3.5" /> Whisper
              </button>
              <button
                onClick={() => onOpenGhostMode('riddle')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-800/60 bg-indigo-950/50 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-900/60 transition"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Riddle
              </button>
              {(session.active_bargain || session.level.level_number >= 5) && (
                <button
                  onClick={() => onOpenGhostMode('bargain')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-800/60 bg-amber-950/50 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-900/60 transition"
                >
                  <Handshake className="w-3.5 h-3.5" /> Bargain
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Shuffle Warning Banner */}
        <AnimatePresence>
          {session.shuffle_history.length > 0 && session.phase === 'decide_stay_switch' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-3 flex items-center justify-between rounded-lg border border-fuchsia-800/50 bg-fuchsia-950/30 px-4 py-2 text-xs text-fuchsia-200"
            >
              <span className="flex items-center gap-2">
                <Shuffle className={`w-4 h-4 ${shufflingAnim ? 'animate-spin' : ''}`} />
                Permutation Complete: Doors swapped positions {session.shuffle_history.length} times!
                Your original door identity is{' '}
                <strong className="text-amber-300">
                  {initialDoor?.numeral} · {initialDoor?.title} ({initialDoor?.sigil})
                </strong>{' '}
                now standing in Slot #{(initialDoor?.position ?? 0) + 1}.
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Doors Grid */}
        <div
          className={`mt-6 grid gap-4 ${
            displayedDoors.length <= 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : displayedDoors.length === 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
          }`}
        >
          {displayedDoors.map((door) => {
            const isChoice = door.is_player_choice;
            const isRevealed = door.is_revealed;
            const isOpened = door.is_opened;

            const canPickInitial = session.phase === 'pick_initial' && !busy;
            const canResolve =
              session.phase === 'decide_stay_switch' && !isRevealed && !busy;

            let borderClass = 'border-slate-700/80 hover:border-purple-500/80';
            if (isOpened && door.outcome === 'prize') {
              borderClass = 'border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.3)]';
            } else if (isOpened && (door.outcome === 'monster' || door.outcome === 'trap')) {
              borderClass = 'border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.28)]';
            } else if (isRevealed) {
              borderClass = 'border-slate-800/60 opacity-55';
            } else if (isChoice) {
              borderClass = 'border-amber-500/90 shadow-[0_0_25px_rgba(245,158,11,0.2)]';
            }

            return (
              <motion.div
                key={door.door_id}
                layout
                transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                className={`relative flex flex-col items-center justify-between rounded-xl border bg-gradient-to-b from-[#171528] to-[#0b0a13] p-4 transition ${borderClass}`}
              >
                <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>SLOT #{door.position + 1}</span>
                  <span className="text-slate-300 font-semibold">{door.numeral}</span>
                </div>

                {/* Archway Illustration */}
                <div className="my-4 relative flex h-32 w-24 items-center justify-center rounded-t-full border-2 border-slate-600/80 bg-[#090811] shadow-inner overflow-hidden">
                  {isRevealed && !isOpened ? (
                    <div className="flex flex-col items-center text-slate-500 px-2 text-center">
                      <span className="text-xl">∅</span>
                      <span className="mt-1 text-[10px] uppercase tracking-wider">
                        Empty Void
                      </span>
                    </div>
                  ) : session.phase === 'resolved' || isOpened ? (
                    <div className="flex flex-col items-center px-2 text-center">
                      <span className="text-3xl">
                        {door.outcome === 'prize'
                          ? '🗝️'
                          : door.outcome === 'monster'
                          ? '👁️'
                          : door.outcome === 'cache'
                          ? '⚗️'
                          : door.outcome === 'trap'
                          ? '🩸'
                          : '🌫️'}
                      </span>
                      <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-200">
                        {door.outcome === 'prize'
                          ? 'Sanctuary Key'
                          : door.outcome}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center">
                      <span className="text-3xl text-purple-200 drop-shadow-[0_0_10px_rgba(192,132,252,0.65)]">
                        {door.sigil}
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-center">
                  <div className="font-display text-sm text-slate-100">
                    {door.title}
                  </div>
                  {isChoice && session.phase !== 'resolved' && (
                    <div className="mt-1 text-[11px] font-medium text-amber-400">
                      Initial Claim ({session.probabilities?.stay_fraction ?? `1/${displayedDoors.length}`})
                    </div>
                  )}
                  {!isChoice && !isRevealed && session.phase === 'decide_stay_switch' && (
                    <div className="mt-1 text-[11px] font-medium text-purple-300">
                      Unopened ({session.probabilities?.switch_fraction})
                    </div>
                  )}
                </div>

                {/* Action Button */}
                <div className="mt-4 w-full">
                  {canPickInitial && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        sfx.playDoorStone();
                        onPickInitial(door.door_id);
                      }}
                      className="w-full rounded-lg border border-purple-600/70 bg-purple-900/40 py-2 text-xs font-semibold uppercase tracking-wider text-purple-100 hover:bg-purple-700/60 transition"
                    >
                      Claim {door.numeral}
                    </button>
                  )}

                  {canResolve && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        sfx.playDoorStone();
                        onResolveFinal(door.door_id);
                      }}
                      className={`w-full rounded-lg py-2 text-xs font-semibold uppercase tracking-wider transition ${
                        isChoice
                          ? 'border border-amber-500/80 bg-amber-900/40 text-amber-100 hover:bg-amber-800/60'
                          : 'border border-emerald-500/80 bg-emerald-900/40 text-emerald-100 hover:bg-emerald-800/60'
                      }`}
                    >
                      {isChoice ? `STAY (${door.numeral})` : `SWITCH → ${door.numeral}`}
                    </button>
                  )}

                  {isRevealed && session.phase === 'decide_stay_switch' && (
                    <div className="w-full rounded-lg border border-slate-800 bg-slate-900/50 py-2 text-center text-[11px] text-slate-500">
                      Banished by Ghost
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Bayesian Insight Collapsible */}
        {session.probabilities && session.phase === 'decide_stay_switch' && (
          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-amber-300">
                  STAY: {session.probabilities.stay_fraction} (
                  {(session.probabilities.stay_probability * 100).toFixed(1)}%)
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-emerald-300">
                  EACH SWITCH: {session.probabilities.switch_fraction} (
                  {(session.probabilities.switch_each_probability * 100).toFixed(1)}%)
                </span>
              </div>
              <button
                onClick={() => setShowMathHint((v) => !v)}
                className="text-xs text-purple-300 hover:text-purple-200 underline underline-offset-4"
              >
                {showMathHint ? 'Hide Bayesian Proof' : 'Why do the odds shift?'}
              </button>
            </div>
            {showMathHint && (
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                {session.probabilities.explanation}
              </p>
            )}
          </div>
        )}

        {/* Resolved Summary & Next Floor CTA */}
        {session.phase === 'resolved' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-emerald-800/60 bg-emerald-950/25 p-4"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-200">{session.round_summary}</p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={onClose}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
              >
                Explore Room First
              </button>
              <button
                disabled={busy}
                onClick={onNextLevel}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-emerald-500 transition shadow-lg shadow-emerald-950/60"
              >
                Descend to Depth {session.level.level_number + 1}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {session.level.has_monsters && session.phase !== 'resolved' && (
          <div className="mt-4 flex items-center gap-2 text-xs text-red-300/85">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              Warning: Unrevealed false thresholds on this floor may harbor abyssal creatures. Check your HP & Stamina before opening!
            </span>
          </div>
        )}
      </motion.div>
    </div>
  );
};
