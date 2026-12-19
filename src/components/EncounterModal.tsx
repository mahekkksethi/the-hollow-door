import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shuffle,
  ShieldAlert,
  Eye,
  HelpCircle,
  Handshake,
  ArrowRight,
  X,
  Flame,
} from 'lucide-react';
import { GhostMode, PublicDoorState, PublicGameSession } from '../types';
import { sfx } from '../audio';
import { AncientDoorIllustration } from './SanctumArt';

interface EncounterModalProps {
  session: PublicGameSession;
  focusedDoorId?: string | null;
  busy: boolean;
  onClose: () => void;
  onPickInitial: (doorId: string) => void;
  onResolveFinal: (doorId: string) => void;
  onNextLevel: () => void;
  onOpenGhostMode: (mode: GhostMode) => void;
}

export const EncounterModal: React.FC<EncounterModalProps> = ({
  session,
  focusedDoorId,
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
      .map((d) => d.door_id),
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

  // Step-by-step Moving Doors permutation choreography
  useEffect(() => {
    const roundKey = `${session.session_id}:L${session.level.level_number}:${session.phase}`;

    if (
      session.phase === 'decide_stay_switch' &&
      session.shuffle_history.length > 0 &&
      animatedRoundKeyRef.current !== roundKey
    ) {
      animatedRoundKeyRef.current = roundKey;
      setLanternPeek(false);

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

      timers.push(
        setTimeout(() => {
          setVeiledIdentity(true);
        }, 580),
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
          }, 700 + idx * 460),
        );
      });

      timers.push(
        setTimeout(() => {
          setIsShuffling(false);
        }, 750 + session.shuffle_history.length * 460),
      );

      return () => timers.forEach(clearTimeout);
    } else {
      setSlotOrder(
        [...session.doors]
          .sort((a, b) => a.position - b.position)
          .map((d) => d.door_id),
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 backdrop-blur-sm p-3 sm:p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        className="sanctum-slab ornate-corners stone-grain relative w-full max-w-5xl rounded-sm p-5 sm:p-8 max-h-[94vh] overflow-y-auto"
      >
        {/* Ritual Header */}
        <div className="flex items-start justify-between gap-4 border-b bronze-hairline pb-4">
          <div>
            <div className="flex items-center gap-3 text-[11px] font-display uppercase tracking-[0.28em] text-[#b8935e]">
              <span>{session.level.name}</span>
              {session.level.shuffles_doors && (
                <span className="inline-flex items-center gap-1 border border-[#8c6d46]/50 bg-[#1a1510] px-2 py-0.5 text-[10px] text-[#eed6a1]">
                  <Shuffle className="w-3 h-3" /> Shifting Thresholds
                </span>
              )}
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-wide text-[#f3dfa8]">
              {session.phase === 'pick_initial' && 'Mark Your First Threshold'}
              {session.phase === 'decide_stay_switch' &&
                (isShuffling
                  ? `Stone Grinds Upon Stone… (${shuffleStepIdx}/${session.shuffle_history.length})`
                  : 'A Hollow Arch Unseals — Hold Your Vow or Forsake It?')}
              {session.phase === 'resolved' && 'Judgement of the Threshold'}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="border border-[#5e482d]/60 bg-[#0f0d0c] p-2 text-[#a89f8d] hover:border-[#b8935e] hover:text-[#f3dfa8] transition"
            title="Step Back into Chamber"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ghost Manuscript Whisper Strip */}
        <div className="mt-4 sanctum-inset px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <p className="font-lore text-xl italic text-[#e4dccb] leading-snug">
            “{session.ghost_line}”
          </p>
          <div className="flex items-center gap-2 shrink-0 font-display text-[11px] tracking-wider uppercase">
            <button
              onClick={() => onOpenGhostMode('whisper')}
              className="inline-flex items-center gap-1.5 border border-[#785c3a]/60 bg-[#171310] px-3 py-1.5 text-[#d4af6a] hover:border-[#d4af6a] hover:text-[#f3dfa8] transition"
            >
              <Eye className="w-3.5 h-3.5" /> Whisper
            </button>
            <button
              onClick={() => onOpenGhostMode('riddle')}
              className="inline-flex items-center gap-1.5 border border-[#785c3a]/60 bg-[#171310] px-3 py-1.5 text-[#e4dccb] hover:border-[#d4af6a] transition"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#b8935e]" /> Riddle
            </button>
            {(session.active_bargain || session.level.level_number >= 2) && (
              <button
                onClick={() => onOpenGhostMode('bargain')}
                className="inline-flex items-center gap-1.5 border border-[#992228]/70 bg-[#240d0f] px-3 py-1.5 text-[#f3dfa8] hover:border-[#c4343b] transition"
              >
                <Handshake className="w-3.5 h-3.5 text-[#c4343b]" /> Blood Pact
              </button>
            )}
          </div>
        </div>

        {/* Moving Doors Tracking Notice */}
        <AnimatePresence>
          {session.shuffle_history.length > 0 && session.phase === 'decide_stay_switch' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#8c6d46]/50 bg-[#19140f] px-4 py-2.5 text-sm text-[#e4dccb]"
            >
              <span className="flex items-center gap-2">
                <Shuffle className={`w-4 h-4 text-[#d4af6a] ${isShuffling ? 'animate-spin' : ''}`} />
                {isShuffling ? (
                  <span>
                    Follow{' '}
                    <strong className="font-display text-[#f3dfa8]">
                      {initialDoor?.numeral} · {initialDoor?.title}
                    </strong>{' '}
                    with your eyes as the monoliths trade places!
                  </span>
                ) : hideRunesForTracking ? (
                  <span>
                    Stone dust veils the carvings after {session.shuffle_history.length} permutations.
                    Recall where <strong className="font-display text-[#f3dfa8]">{initialDoor?.numeral}</strong>{' '}
                    settled—or raise your oil lantern.
                  </span>
                ) : (
                  <span>
                    Lantern Light Raised: Your marked door{' '}
                    <strong className="font-display text-[#f3dfa8]">
                      {initialDoor?.numeral} ({initialDoor?.sigil})
                    </strong>{' '}
                    now stands at Recess #{(initialDoor?.position ?? 0) + 1}.
                  </span>
                )}
              </span>

              {!isShuffling && hideRunesForTracking && (
                <button
                  onClick={() => {
                    sfx.playGhostChime();
                    setLanternPeek(true);
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#b8935e] bg-[#261e14] px-3 py-1 font-display text-[11px] uppercase tracking-wider text-[#f3dfa8] hover:bg-[#362a1b] transition"
                >
                  <Flame className="w-3.5 h-3.5 text-[#f59e0b]" /> Raise Lantern
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Physical Architectural Doors Row */}
        <div
          className={`mt-6 grid gap-4 ${
            slotOrder.length <= 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : slotOrder.length === 4
              ? 'grid-cols-2 lg:grid-cols-4'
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
            const isWalkedUpFocus =
              session.phase === 'pick_initial' && focusedDoorId === door.door_id;

            const canPickInitial = session.phase === 'pick_initial' && !busy;
            const canResolve =
              session.phase === 'decide_stay_switch' &&
              !isRevealed &&
              !busy &&
              !isShuffling;

            let frameStyle = 'border-[#3d3329] hover:border-[#b8935e] bg-[#110f0e]/90';
            if (isOpened && door.outcome === 'prize') {
              frameStyle =
                'border-[#d4af6a] bg-gradient-to-b from-[#241c11] to-[#0d0b0a] shadow-[0_0_38px_rgba(212,175,106,0.25)]';
            } else if (isOpened && (door.outcome === 'monster' || door.outcome === 'trap')) {
              frameStyle =
                'border-[#992228] bg-gradient-to-b from-[#240d0f] to-[#0d0b0a] shadow-[0_0_32px_rgba(153,34,40,0.3)]';
            } else if (isRevealed) {
              frameStyle = 'border-[#24201c] bg-[#090808]/80 opacity-60';
            } else if ((isChoice && !veiled) || isWalkedUpFocus) {
              frameStyle =
                'border-[#d4af6a]/90 bg-gradient-to-b from-[#1d1812] to-[#0e0c0b] shadow-[0_0_26px_rgba(212,175,106,0.16)]';
            }

            return (
              <motion.div
                key={door.door_id}
                layout
                transition={{ type: 'spring', stiffness: 230, damping: 26 }}
                className={`relative flex flex-col items-center justify-between border p-4 transition ${frameStyle}`}
              >
                {/* Top Carved Lintel Info */}
                <div className="w-full flex items-center justify-between text-[11px] font-mono text-[#7d7466]">
                  <span>RECESS {slotIdx + 1}</span>
                  <span className="font-display tracking-widest text-[#d4af6a]">
                    {veiled ? '—' : door.numeral}
                  </span>
                </div>

                {/* Bespoke Architectural Stone & Timber Door */}
                <div
                  onClick={() => {
                    if (canPickInitial) {
                      sfx.playDoorStone();
                      onPickInitial(door.door_id);
                    } else if (canResolve) {
                      sfx.playDoorStone();
                      onResolveFinal(door.door_id);
                    }
                  }}
                  className={canPickInitial || canResolve ? 'cursor-pointer my-1' : 'my-1'}
                >
                  <AncientDoorIllustration
                    doorId={door.door_id}
                    title={door.title}
                    sigil={door.sigil}
                    isChoice={isChoice}
                    isRevealed={isRevealed}
                    isOpened={isOpened || session.phase === 'resolved'}
                    veiled={veiled}
                    outcome={door.outcome}
                  />
                </div>

                {/* Door Title & Probability Inscription */}
                <div className="text-center w-full">
                  <div className="font-display text-sm tracking-wide text-[#e4dccb]">
                    {veiled ? 'Veiled Archway' : door.title}
                  </div>

                  {isRevealed && !isOpened && (
                    <div className="mt-0.5 text-xs italic text-[#7d7466]">
                      Beast banished by the Ghost — empty cage
                    </div>
                  )}

                  {!isRevealed && !isOpened && door.revealed_hint && !veiled && (
                    <div className="mt-1 inline-block border border-[#992228] bg-[#260d10] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#f28b92]">
                      ⚠ {door.revealed_hint}
                    </div>
                  )}

                  {(session.phase === 'resolved' || isOpened) && door.outcome && (
                    <div
                      className={`mt-0.5 font-display text-xs uppercase tracking-widest ${
                        door.outcome === 'prize'
                          ? 'text-[#f3dfa8]'
                          : door.outcome === 'monster' || door.outcome === 'trap'
                          ? 'text-[#e06c75]'
                          : 'text-[#a89f8d]'
                      }`}
                    >
                      {door.outcome === 'prize'
                        ? 'Sanctuary Key'
                        : door.outcome === 'cache'
                        ? 'Alchemical Cache'
                        : door.outcome === 'trap'
                        ? 'Iron Blood-Snare'
                        : door.outcome === 'monster'
                        ? 'Threshold Beast'
                        : 'Barren Ash'}
                    </div>
                  )}

                  {!veiled && isChoice && session.phase === 'decide_stay_switch' && (
                    <div className="mt-1 font-mono text-[11px] text-[#d4af6a]">
                      Marked Seal · {session.probabilities?.stay_fraction} (
                      {((session.probabilities?.stay_probability ?? 1 / 3) * 100).toFixed(1)}%)
                    </div>
                  )}

                  {!veiled &&
                    !isChoice &&
                    !isRevealed &&
                    session.phase === 'decide_stay_switch' && (
                      <div className="mt-1 font-mono text-[11px] text-[#eed6a1]">
                        Rival Arch · {session.probabilities?.switch_fraction} (
                        {((session.probabilities?.switch_each_probability ?? 2 / 3) * 100).toFixed(
                          1,
                        )}
                        %)
                      </div>
                    )}
                </div>

                {/* Deliberate Ritual Action Seal */}
                <div className="mt-3.5 w-full">
                  {canPickInitial && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        sfx.playDoorStone();
                        onPickInitial(door.door_id);
                      }}
                      className="w-full border border-[#8c6d46]/80 bg-[#1c1611] hover:bg-[#2b2117] hover:border-[#d4af6a] py-2 font-display text-xs uppercase tracking-[0.18em] text-[#eed6a1] transition"
                    >
                      Place Seal on {door.numeral}
                    </button>
                  )}

                  {session.phase === 'decide_stay_switch' && isShuffling && !isRevealed && (
                    <div className="w-full border border-[#4a4138] bg-[#12100e] py-2 text-center font-display text-[11px] uppercase tracking-widest text-[#a89f8d]">
                      Grinding Stone…
                    </div>
                  )}

                  {canResolve && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        sfx.playDoorStone();
                        onResolveFinal(door.door_id);
                      }}
                      className={`w-full py-2 font-display text-xs uppercase tracking-[0.16em] transition ${
                        veiled
                          ? 'border border-[#8c6d46] bg-[#1d1712] text-[#eed6a1] hover:bg-[#2c2219]'
                          : isChoice
                          ? 'border border-[#8c6d46] bg-[#1a1510] text-[#d4af6a] hover:bg-[#282017]'
                          : 'border border-[#d4af6a] bg-gradient-to-b from-[#332615] to-[#1e160d] text-[#f3dfa8] hover:from-[#44331c] shadow-[0_0_18px_rgba(212,175,106,0.18)]'
                      }`}
                    >
                      {veiled
                        ? `Unseal Recess #${slotIdx + 1}`
                        : isChoice
                        ? `Hold Vow · Stay (${door.numeral})`
                        : `Forsake & Switch → ${door.numeral}`}
                    </button>
                  )}

                  {isRevealed && session.phase === 'decide_stay_switch' && (
                    <div className="w-full border border-[#24201c] bg-[#0c0b0a] py-2 text-center font-display text-[10px] uppercase tracking-widest text-[#5c5549]">
                      Unsealed Void
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Satisfying Visual Stay vs Switch Probability Scale */}
        {session.probabilities && session.phase === 'decide_stay_switch' && (
          <div className="mt-5 sanctum-inset p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4 font-mono">
                <span className="text-[#a89f8d]">
                  STAY:{' '}
                  <strong className="text-[#d4af6a]">
                    {session.probabilities.stay_fraction} (
                    {(session.probabilities.stay_probability * 100).toFixed(1)}%)
                  </strong>
                </span>
                <span className="text-[#4a4138]">|</span>
                <span className="text-[#e4dccb]">
                  SWITCH:{' '}
                  <strong className="text-[#f3dfa8]">
                    {session.probabilities.switch_fraction} (
                    {(session.probabilities.switch_each_probability * 100).toFixed(1)}%)
                  </strong>
                </span>
              </div>
              <button
                onClick={() => setShowMathHint((v) => !v)}
                className="font-lore italic text-sm text-[#d4af6a] hover:text-[#f3dfa8] underline underline-offset-4"
              >
                {showMathHint ? 'Conceal Inscription' : 'Read the Conditional Proof'}
              </button>
            </div>

            {/* Proportional Brass & Aged-Gold Balance Bar */}
            <div className="h-2 w-full bg-[#090808] border border-[#342e28] flex overflow-hidden">
              <div
                className="h-full bg-[#6e563a] transition-all duration-500"
                style={{ width: `${session.probabilities.stay_probability * 100}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#b8935e] to-[#eed6a1] transition-all duration-500"
                style={{ width: `${(1 - session.probabilities.stay_probability) * 100}%` }}
              />
            </div>

            {showMathHint && (
              <p className="pt-1 font-lore text-base text-[#c8beac] leading-relaxed">
                {session.probabilities.explanation}
              </p>
            )}
          </div>
        )}

        {/* Resolved Outcome Plaque & Descent */}
        {session.phase === 'resolved' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border border-[#b8935e]/60 bg-gradient-to-r from-[#1f1912] via-[#13100e] to-[#1f1912] p-4"
          >
            <p className="font-lore text-lg text-[#eed6a1]">{session.round_summary}</p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={onClose}
                className="border border-[#5e482d] bg-[#12100e] px-4 py-2 font-display text-xs uppercase tracking-wider text-[#c8beac] hover:border-[#b8935e] transition"
              >
                Walk Chamber
              </button>
              <button
                disabled={busy}
                onClick={onNextLevel}
                className="inline-flex items-center gap-2 border border-[#eed6a1] bg-gradient-to-b from-[#3d2e1a] to-[#241a0e] px-5 py-2 font-display text-xs uppercase tracking-[0.18em] text-[#f3dfa8] hover:from-[#4f3c22] transition shadow-lg"
              >
                Descend to Depth {session.level.level_number + 1}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {session.level.has_monsters && session.phase !== 'resolved' && (
          <div className="mt-4 flex items-center gap-2 text-sm font-lore italic text-[#d17b80]">
            <ShieldAlert className="w-4 h-4 text-[#b83239] shrink-0" />
            <span>
              Scratching echoes behind the oak: false thresholds at this depth may unleash starving
              wardens. Tend your vitality before unsealing.
            </span>
          </div>
        )}
      </motion.div>
    </div>
  );
};
