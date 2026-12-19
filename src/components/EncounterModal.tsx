import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Shuffle,
  ShieldAlert,
  CheckCircle2,
  Eye,
  HelpCircle,
  Handshake,
  ArrowRight,
  X,
  Flame,
} from 'lucide-react';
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
  const [slotOrder, setSlotOrder] = useState<string[]>(() =>
    [...session.doors]
      .sort((a, b) => a.position - b.position)
      .map((d) => d.door_id)
  );
  const [shuffleStepIdx, setShuffleStepIdx] = useState<number>(0);
  const [isShuffling, setIsShuffling] = useState(false);
  const [veiledIdentity, setVeiledIdentity] = useState(false);
  const [lanternPeek, setLanternPeek] = useState(false);
  const [showMathHint, setShowMathHint] = useState(false);

  const animatedRoundKeyRef = useRef<string>('');

  const doorMap = useMemo(() => {
    const map = new Map<string, PublicDoorState>();
    session.doors.forEach((d) => map.set(d.door_id, d));
    return map;
  }, [session.doors]);

  // Replay exact step-by-step pairwise permutation swaps when Moving Doors trigger!
  useEffect(() => {
    const roundKey = `${session.session_id}:L${session.level.level_number}:${session.phase}`;

    if (
      session.phase === 'decide_stay_switch' &&
      session.shuffle_history.length > 0 &&
      animatedRoundKeyRef.current !== roundKey
    ) {
      animatedRoundKeyRef.current = roundKey;
      setLanternPeek(false);

      // Reconstruct pre-shuffle slot positions by reversing shuffle_history
      const posByDoor = new Map<string, number>();
      session.doors.forEach((d) => posByDoor.set(d.door_id, d.position));

      for (let i = session.shuffle_history.length - 1; i >= 0; i--) {
        const sw = session.shuffle_history[i];
        const pa = posByDoor.get(sw.door_a_id)!;
        const pb = posByDoor.get(sw.door_b_id)!;
        posByDoor.set(sw.door_a_id, pb);
        posByDoor.set(sw.door_b_id, pa);
      }

      const initialSlots = [...session.doors]
        .sort((a, b) => (posByDoor.get(a.door_id) ?? 0) - (posByDoor.get(b.door_id) ?? 0))
        .map((d) => d.door_id);

      setSlotOrder(initialSlots);
      setVeiledIdentity(false);
      setIsShuffling(true);
      setShuffleStepIdx(0);

      const timers: ReturnType<typeof setTimeout>[] = [];

      // Pause 650ms so player clearly sees their chosen door + Ghost's revealed door, then veil & permute!
      timers.push(
        setTimeout(() => {
          setVeiledIdentity(true);
        }, 580)
      );

      let workingSlots = [...initialSlots];
      session.shuffle_history.forEach((sw, idx) => {
        timers.push(
          setTimeout(() => {
            const nextSlots = [...workingSlots];
            const idxA = nextSlots.indexOf(sw.door_a_id);
            const idxB = nextSlots.indexOf(sw.door_b_id);
            if (idxA !== -1 && idxB !== -1) {
              [nextSlots[idxA], nextSlots[idxB]] = [nextSlots[idxB], nextSlots[idxA]];
            }
            workingSlots = nextSlots;
            sfx.playDoorStone();
            setShuffleStepIdx(idx + 1);
            setSlotOrder(nextSlots);
          }, 700 + idx * 460)
        );
      });

      timers.push(
        setTimeout(() => {
          setIsShuffling(false);
        }, 750 + session.shuffle_history.length * 460)
      );

      return () => timers.forEach(clearTimeout);
    } else {
      setSlotOrder(
        [...session.doors]
          .sort((a, b) => a.position - b.position)
          .map((d) => d.door_id)
      );
      if (session.phase !== 'decide_stay_switch') {
        setVeiledIdentity(false);
        setIsShuffling(false);
      }
    }
  }, [
    session.session_id,
    session.level.level_number,
    session.phase,
    session.doors,
    session.shuffle_history,
  ]);

  const initialDoor = session.doors.find((d) => d.door_id === session.initial_door_id);
  const hideRunesForTracking =
    veiledIdentity &&
    !lanternPeek &&
    session.phase === 'decide_stay_switch' &&
    session.level.shuffles_doors;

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
              {session.phase === 'decide_stay_switch' &&
                (isShuffling
                  ? `Thresholds Permuting... (Swap ${shuffleStepIdx}/${session.shuffle_history.length})`
                  : 'The Veil Parts — Stay or Switch?')}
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

        {/* Moving Doors Tracking Status Banner */}
        <AnimatePresence>
          {session.shuffle_history.length > 0 && session.phase === 'decide_stay_switch' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-fuchsia-800/50 bg-fuchsia-950/30 px-4 py-2 text-xs text-fuchsia-200"
            >
              <span className="flex items-center gap-2">
                <Shuffle className={`w-4 h-4 ${isShuffling ? 'animate-spin' : ''}`} />
                {isShuffling ? (
                  <span>
                    Keep your eyes on{' '}
                    <strong className="text-amber-300">
                      {initialDoor?.numeral} · {initialDoor?.title}
                    </strong>{' '}
                    as the stone monoliths permute!
                  </span>
                ) : hideRunesForTracking ? (
                  <span>
                    Runes veiled by stone dust after {session.shuffle_history.length} swaps! Track where{' '}
                    <strong className="text-amber-300">{initialDoor?.numeral}</strong> moved—or raise your lantern to verify.
                  </span>
                ) : (
                  <span>
                    Lantern Sight active: Your original claim{' '}
                    <strong className="text-amber-300">
                      {initialDoor?.numeral} ({initialDoor?.sigil})
                    </strong>{' '}
                    now stands at Slot #{(initialDoor?.position ?? 0) + 1}.
                  </span>
                )}
              </span>

              {!isShuffling && hideRunesForTracking && (
                <button
                  onClick={() => {
                    sfx.playGhostChime();
                    setLanternPeek(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-600/60 bg-amber-950/50 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-900/60 transition"
                >
                  <Flame className="w-3 h-3" /> Raise Lantern (Unveil Sigils)
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Doors Grid */}
        <div
          className={`mt-6 grid gap-4 ${
            slotOrder.length <= 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : slotOrder.length === 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
          }`}
        >
          {slotOrder.map((doorId, slotIdx) => {
            const door = doorMap.get(doorId);
            if (!door) return null;

            const isChoice = door.is_player_choice;
            const isRevealed = door.is_revealed;
            const isOpened = door.is_opened;
            const veiled = hideRunesForTracking && !isRevealed && !isOpened;

            const canPickInitial = session.phase === 'pick_initial' && !busy;
            const canResolve =
              session.phase === 'decide_stay_switch' &&
              !isRevealed &&
              !busy &&
              !isShuffling;

            let borderClass = 'border-slate-700/80 hover:border-purple-500/80';
            if (isOpened && door.outcome === 'prize') {
              borderClass = 'border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.3)]';
            } else if (isOpened && (door.outcome === 'monster' || door.outcome === 'trap')) {
              borderClass = 'border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.28)]';
            } else if (isRevealed) {
              borderClass = 'border-slate-800/60 opacity-55';
            } else if (isChoice && !veiled) {
              borderClass = 'border-amber-500/90 shadow-[0_0_25px_rgba(245,158,11,0.2)]';
            }

            return (
              <motion.div
                key={door.door_id}
                layout
                transition={{ type: 'spring', stiffness: 250, damping: 25 }}
                className={`relative flex flex-col items-center justify-between rounded-xl border bg-gradient-to-b from-[#171528] to-[#0b0a13] p-4 transition ${borderClass}`}
              >
                <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>SLOT #{slotIdx + 1}</span>
                  <span className="text-slate-300 font-semibold">
                    {veiled ? '???' : door.numeral}
                  </span>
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
                        {veiled ? '❖' : door.sigil}
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-center">
                  <div className="font-display text-sm text-slate-100">
                    {veiled ? 'Shifted Monolith' : door.title}
                  </div>
                  {!veiled && isChoice && session.phase !== 'resolved' && (
                    <div className="mt-1 text-[11px] font-medium text-amber-400">
                      Initial Claim (
                      {session.probabilities?.stay_fraction ?? `1/${slotOrder.length}`})
                    </div>
                  )}
                  {!veiled &&
                    !isChoice &&
                    !isRevealed &&
                    session.phase === 'decide_stay_switch' && (
                      <div className="mt-1 text-[11px] font-medium text-purple-300">
                        Unopened ({session.probabilities?.switch_fraction})
                      </div>
                    )}
                  {veiled && (
                    <div className="mt-1 text-[11px] font-medium text-fuchsia-300/80">
                      Identity Veiled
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

                  {session.phase === 'decide_stay_switch' && isShuffling && !isRevealed && (
                    <div className="w-full rounded-lg border border-fuchsia-900/50 bg-fuchsia-950/30 py-2 text-center text-[11px] text-fuchsia-300 animate-pulse">
                      Shifting...
                    </div>
                  )}

                  {canResolve && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        sfx.playDoorStone();
                        onResolveFinal(door.door_id);
                      }}
                      className={`w-full rounded-lg py-2 text-xs font-semibold uppercase tracking-wider transition ${
                        veiled
                          ? 'border border-purple-500/80 bg-purple-900/40 text-purple-100 hover:bg-purple-800/60'
                          : isChoice
                          ? 'border border-amber-500/80 bg-amber-900/40 text-amber-100 hover:bg-amber-800/60'
                          : 'border border-emerald-500/80 bg-emerald-900/40 text-emerald-100 hover:bg-emerald-800/60'
                      }`}
                    >
                      {veiled
                        ? `Unseal Slot #${slotIdx + 1}`
                        : isChoice
                        ? `STAY (${door.numeral})`
                        : `SWITCH → ${door.numeral}`}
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
