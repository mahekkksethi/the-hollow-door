import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shuffle,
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

  const animatedRoundKeyRef = useRef<string>('');

  const doorMap = useMemo(() => {
    const map = new Map<string, PublicDoorState>();
    session.doors.forEach((d) => map.set(d.door_id, d));
    return map;
  }, [session.doors]);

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

  const stayPct = Math.round((session.probabilities?.stay_probability ?? 1 / slotOrder.length) * 100);
  const switchPct = Math.round(
    (session.probabilities?.switch_each_probability ?? 2 / slotOrder.length) * 100,
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 backdrop-blur-sm p-3 sm:p-5">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        className="sanctum-slab ornate-corners stone-grain relative w-full max-w-5xl p-5 sm:p-7 max-h-[94vh] overflow-y-auto"
      >
        {/* Top Row: Intuitive 3-Step Pill + Close */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bronze-hairline pb-3.5">
          <div className="flex items-center gap-2 sm:gap-3 font-display text-xs uppercase tracking-wider">
            <span
              className={`px-2.5 py-1 border ${
                session.phase === 'pick_initial'
                  ? 'border-[#f3dfa8] bg-[#2c2214] text-[#f3dfa8] font-bold'
                  : 'border-[#342e28] text-[#7d7466]'
              }`}
            >
              1 · Pick a Door
            </span>
            <span className="text-[#5e482d]">→</span>
            <span
              className={`px-2.5 py-1 border ${
                session.phase === 'decide_stay_switch'
                  ? 'border-[#f3dfa8] bg-[#2c2214] text-[#f3dfa8] font-bold'
                  : 'border-[#342e28] text-[#7d7466]'
              }`}
            >
              2 · Stay or Switch!
            </span>
            <span className="text-[#5e482d]">→</span>
            <span
              className={`px-2.5 py-1 border ${
                session.phase === 'resolved'
                  ? 'border-[#f3dfa8] bg-[#2c2214] text-[#f3dfa8] font-bold'
                  : 'border-[#342e28] text-[#7d7466]'
              }`}
            >
              3 · Open & Survive
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenGhostMode('riddle')}
              className="inline-flex items-center gap-1 border border-[#785c3a] bg-[#19140f] hover:border-[#f3dfa8] px-3 py-1 font-display text-[11px] uppercase tracking-wider text-[#eed6a1] transition"
              title="Solve a quick riddle to mark 1 dangerous door!"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#d4af6a]" /> Get Door Hint
            </button>
            {(session.active_bargain || session.level.level_number >= 2) && (
              <button
                onClick={() => onOpenGhostMode('bargain')}
                className="inline-flex items-center gap-1 border border-[#992228] bg-[#240d0f] hover:border-[#ef4444] px-3 py-1 font-display text-[11px] uppercase tracking-wider text-[#f3dfa8] transition"
              >
                <Handshake className="w-3.5 h-3.5 text-[#ef4444]" /> Pact
              </button>
            )}
            <button
              onClick={() => onOpenGhostMode('whisper')}
              className="inline-flex items-center gap-1 border border-[#4a4138] bg-[#12100e] hover:border-[#b8935e] px-2.5 py-1 font-display text-[11px] uppercase tracking-wider text-[#c8beac] transition"
            >
              <Eye className="w-3.5 h-3.5" /> Ask Ghost
            </button>
            <button
              onClick={onClose}
              className="border border-[#4a4138] bg-[#0f0d0c] p-1.5 text-[#a89f8d] hover:text-[#f3dfa8]"
              title="Back to Room"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clear, Short 1-Line Action Headline */}
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl text-[#f3dfa8]">
              {session.phase === 'pick_initial' &&
                'Click any door to lock in your first choice (1 Key, rest are Monsters!)'}
              {session.phase === 'decide_stay_switch' &&
                (isShuffling
                  ? `Watch closely! Doors are swapping places (${shuffleStepIdx}/${session.shuffle_history.length})…`
                  : `1 Monster Door Eliminated! Switch (${switchPct}% Key) or Stay (${stayPct}% Key)?`)}
              {session.phase === 'resolved' && 'Door Unsealed — Spiral Stairs Open!'}
            </h2>
            <p className="font-lore italic text-base text-[#c8beac] mt-0.5">
              “{session.ghost_line}”
            </p>
          </div>

          {!isShuffling && hideRunesForTracking && (
            <button
              onClick={() => {
                sfx.playGhostChime();
                setLanternPeek(true);
              }}
              className="shrink-0 inline-flex items-center gap-1.5 border border-[#f3dfa8] bg-[#2e2314] px-3.5 py-2 font-display text-xs uppercase tracking-wider text-[#f3dfa8] hover:bg-[#3f301b] transition"
            >
              <Flame className="w-4 h-4 text-[#f59e0b]" /> Reveal Door Runes
            </button>
          )}
        </div>

        {/* Doors Grid */}
        <div
          className={`mt-5 grid gap-4 ${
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

            let frameStyle = 'border-[#3d3329] hover:border-[#d4af6a] bg-[#110f0e]/95';
            if (isOpened && door.outcome === 'prize') {
              frameStyle =
                'border-[#f3dfa8] bg-gradient-to-b from-[#281f12] to-[#0d0b0a] shadow-[0_0_38px_rgba(243,223,168,0.28)]';
            } else if (isOpened && (door.outcome === 'monster' || door.outcome === 'trap')) {
              frameStyle =
                'border-[#b83239] bg-gradient-to-b from-[#260d10] to-[#0d0b0a] shadow-[0_0_32px_rgba(184,50,57,0.3)]';
            } else if (isRevealed) {
              frameStyle = 'border-[#221e1b] bg-[#090808]/75 opacity-55';
            } else if (canResolve && !isChoice && !veiled) {
              frameStyle =
                'border-[#d4af6a] bg-gradient-to-b from-[#1f1911] to-[#0e0c0b] shadow-[0_0_24px_rgba(212,175,106,0.18)]';
            } else if ((isChoice && !veiled) || isWalkedUpFocus) {
              frameStyle = 'border-[#9a784c] bg-[#17130f]';
            }

            return (
              <motion.div
                key={door.door_id}
                layout
                transition={{ type: 'spring', stiffness: 230, damping: 26 }}
                className={`relative flex flex-col items-center justify-between border p-3.5 transition ${frameStyle}`}
              >
                {/* Top Slot + Big Clear Odds Pill */}
                <div className="w-full flex items-center justify-between text-xs font-mono">
                  <span className="text-[#8f8677]">
                    {veiled ? `Slot #${slotIdx + 1}` : `Door ${door.numeral}`}
                  </span>

                  {session.phase === 'decide_stay_switch' && !isRevealed && !veiled && (
                    <span
                      className={`px-2 py-0.5 font-bold ${
                        isChoice
                          ? 'bg-[#211b15] text-[#c8beac] border border-[#5e482d]'
                          : 'bg-[#332613] text-[#f3dfa8] border border-[#d4af6a]'
                      }`}
                    >
                      {isChoice ? `${stayPct}% Key` : `★ ${switchPct}% Key`}
                    </span>
                  )}
                  {isRevealed && !isOpened && (
                    <span className="text-[10px] uppercase text-[#6e6659]">Eliminated</span>
                  )}
                </div>

                {/* Clickable Ancient Door Art */}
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

                {/* Short Clear Subtitle / Hint */}
                <div className="text-center w-full min-h-[26px]">
                  {!isRevealed && !isOpened && door.revealed_hint && !veiled ? (
                    <div className="inline-block border border-[#b83239] bg-[#2a0d10] px-2 py-0.5 font-mono text-[10px] uppercase text-[#fca5a5]">
                      ⚠ {door.revealed_hint}
                    </div>
                  ) : (
                    <div className="font-display text-xs tracking-wide text-[#c8beac]">
                      {veiled ? 'Moved Door' : door.title}
                    </div>
                  )}
                </div>

                {/* Big Intuitive Action Button */}
                <div className="mt-2.5 w-full">
                  {canPickInitial && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        sfx.playDoorStone();
                        onPickInitial(door.door_id);
                      }}
                      className="w-full border border-[#b8935e] bg-[#211a12] hover:bg-[#33271a] py-2 font-display text-xs font-bold uppercase tracking-widest text-[#f3dfa8] transition"
                    >
                      Pick Door {door.numeral}
                    </button>
                  )}

                  {session.phase === 'decide_stay_switch' && isShuffling && !isRevealed && (
                    <div className="w-full border border-[#4a4138] bg-[#12100e] py-2 text-center font-display text-xs uppercase text-[#d4af6a] flex items-center justify-center gap-1.5">
                      <Shuffle className="w-3.5 h-3.5 animate-spin" /> Swapping…
                    </div>
                  )}

                  {canResolve && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        sfx.playDoorStone();
                        onResolveFinal(door.door_id);
                      }}
                      className={`w-full py-2.5 font-display text-xs font-bold uppercase tracking-wider transition ${
                        veiled
                          ? 'border border-[#b8935e] bg-[#211a12] text-[#f3dfa8] hover:bg-[#33271a]'
                          : isChoice
                          ? 'border border-[#6e563a] bg-[#181410] text-[#c8beac] hover:bg-[#262019]'
                          : 'border border-[#f3dfa8] bg-gradient-to-b from-[#3d2e18] to-[#241a0d] text-[#f3dfa8] hover:from-[#523e20] shadow-[0_0_20px_rgba(243,223,168,0.22)]'
                      }`}
                    >
                      {veiled
                        ? `Open Slot #${slotIdx + 1}`
                        : isChoice
                        ? `Stay (${stayPct}%)`
                        : `★ Switch Here (${switchPct}%)`}
                    </button>
                  )}

                  {isRevealed && session.phase === 'decide_stay_switch' && (
                    <div className="w-full border border-[#24201c] bg-[#0c0b0a] py-2 text-center font-mono text-[11px] text-[#5c5549]">
                      Empty Cage
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Resolved Summary & Next Depth Button */}
        {session.phase === 'resolved' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-4 border border-[#d4af6a] bg-[#1d1710] p-4"
          >
            <p className="font-lore text-lg text-[#f3dfa8]">{session.round_summary}</p>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={onClose}
                className="border border-[#5e482d] bg-[#12100e] px-3.5 py-2 font-display text-xs uppercase tracking-wider text-[#c8beac] hover:border-[#b8935e]"
              >
                Explore Room
              </button>
              <button
                disabled={busy}
                onClick={onNextLevel}
                className="inline-flex items-center gap-2 border border-[#f3dfa8] bg-[#3b2c17] hover:bg-[#4f3b1f] px-5 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#f3dfa8] transition"
              >
                Next Depth ({session.level.level_number + 1})
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
