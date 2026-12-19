import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sword,
  Shield,
  Volume2,
  VolumeX,
  Compass,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { gameApi } from './api';
import { CombatActionType, GhostMode, PublicGameSession } from './types';
import { HollowCanvas } from './game/HollowCanvas';
import { EncounterModal } from './components/EncounterModal';
import { MonsterArena } from './components/MonsterArena';
import { GhostCommunionModal } from './components/GhostCommunionModal';
import { ProbabilityCodexModal } from './components/ProbabilityCodexModal';
import { AncientDoorIllustration } from './components/SanctumArt';
import { sfx } from './audio';

const ROMAN_DEPTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export const App: React.FC = () => {
  const [session, setSession] = useState<PublicGameSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [startLevelChoice, setStartLevelChoice] = useState(1);

  const [showEncounterModal, setShowEncounterModal] = useState(false);
  const [focusedDoorId, setFocusedDoorId] = useState<string | null>(null);
  const [ghostModalMode, setGhostModalMode] = useState<GhostMode | null>(null);
  const [showCodex, setShowCodex] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);

  // Atmospheric screen feedback pulses & ephemeral Ghost whisper banner
  const [screenFlash, setScreenFlash] = useState<'damage' | 'boon' | null>(null);
  const [whisperVisible, setWhisperVisible] = useState(false);
  const [chapterBanner, setChapterBanner] = useState<{ num: number; name: string; sub: string } | null>(
    null,
  );

  const prevHpRef = useRef<number | null>(null);
  const prevLevelRef = useRef<number | null>(null);
  const prevGhostLineRef = useRef<string>('');

  // Track HP changes, floor transitions, and new Ghost utterances for diegetic feedback
  useEffect(() => {
    if (!session) {
      prevHpRef.current = null;
      prevLevelRef.current = null;
      return;
    }

    if (prevHpRef.current !== null) {
      if (session.player.hp < prevHpRef.current) {
        setScreenFlash('damage');
        const t = setTimeout(() => setScreenFlash(null), 520);
        prevHpRef.current = session.player.hp;
        return () => clearTimeout(t);
      } else if (session.player.hp > prevHpRef.current) {
        setScreenFlash('boon');
        const t = setTimeout(() => setScreenFlash(null), 600);
        prevHpRef.current = session.player.hp;
        return () => clearTimeout(t);
      }
    }
    prevHpRef.current = session.player.hp;
  }, [session?.player.hp]);

  useEffect(() => {
    if (!session) return;
    if (prevLevelRef.current !== session.level.level_number) {
      prevLevelRef.current = session.level.level_number;
      setChapterBanner({
        num: session.level.level_number,
        name: session.level.name.replace(/^LEVEL \d+ — /, ''),
        sub: session.level.subtitle,
      });
      const t = setTimeout(() => setChapterBanner(null), 2900);
      return () => clearTimeout(t);
    }
  }, [session?.level.level_number]);

  useEffect(() => {
    if (!session?.ghost_line) return;
    if (prevGhostLineRef.current !== session.ghost_line) {
      prevGhostLineRef.current = session.ghost_line;
      setWhisperVisible(true);
      const t = setTimeout(() => setWhisperVisible(false), 6800);
      return () => clearTimeout(t);
    }
  }, [session?.ghost_line]);

  const startNewRun = async (level = startLevelChoice) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      sfx.startAmbience();
      const next = await gameApi.startSession(level);
      sfx.playGhostChime();
      setSession(next);
      setShowEncounterModal(false);
      setFocusedDoorId(null);
      setGhostModalMode(null);
      setPaused(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Sanctum unreachable. Ensure the FastAPI server is running.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInteractDoor = useCallback(
    async (doorId: string) => {
      if (!session) return;
      sfx.playDoorStone();
      setFocusedDoorId(doorId);
      setShowEncounterModal(true);
    },
    [session],
  );

  const handleInteractPickup = useCallback(
    async (pickupId: string) => {
      if (!session || busy) return;
      setBusy(true);
      try {
        const updated = await gameApi.collectPickup(session.session_id, pickupId);
        sfx.playRelicWin();
        setScreenFlash('boon');
        setTimeout(() => setScreenFlash(null), 500);
        setSession(updated);
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Interaction failed');
      } finally {
        setBusy(false);
      }
    },
    [session, busy],
  );

  const handlePickInitialDoor = async (doorId: string) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const updated = await gameApi.pickInitialDoor(session.session_id, doorId);
      setSession(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to mark door');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveFinalDoor = async (doorId: string) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const updated = await gameApi.resolveFinalDoor(session.session_id, doorId);
      const openedOutcome = updated.doors.find((d) => d.door_id === doorId)?.outcome;
      if (updated.phase === 'combat') {
        sfx.playHit(true);
        setScreenFlash('damage');
        setTimeout(() => setScreenFlash(null), 520);
        setShowEncounterModal(false);
      } else if (openedOutcome === 'prize') {
        sfx.playRelicWin();
        setScreenFlash('boon');
        setTimeout(() => setScreenFlash(null), 700);
      } else if (openedOutcome === 'trap') {
        sfx.playHit(false);
        setScreenFlash('damage');
        setTimeout(() => setScreenFlash(null), 520);
      }
      setSession(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to unseal door');
    } finally {
      setBusy(false);
    }
  };

  const handleCombatAction = async (action: CombatActionType, itemId?: string) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const updated = await gameApi.combatAction(session.session_id, action, itemId);
      if (updated.phase === 'resolved') {
        sfx.playRelicWin();
        setScreenFlash('boon');
        setTimeout(() => setScreenFlash(null), 650);
      }
      setSession(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Combat action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleNextLevel = useCallback(async () => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const updated = await gameApi.nextLevel(session.session_id);
      sfx.playDoorStone();
      setSession(updated);
      setShowEncounterModal(false);
      setFocusedDoorId(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Cannot descend yet');
    } finally {
      setBusy(false);
    }
  }, [session, busy]);

  const handleUseItem = async (itemId: string) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const updated = await gameApi.useItem(session.session_id, itemId);
      sfx.playGhostChime();
      setSession(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Cannot use item');
    } finally {
      setBusy(false);
    }
  };

  const toggleMute = () => {
    sfx.muted = !muted;
    setMuted(!muted);
  };

  // ============================================================================
  // ATMOSPHERIC DARK-FANTASY TITLE SANCTUM
  // ============================================================================
  if (!session) {
    return (
      <div className="relative h-screen w-screen overflow-y-auto bg-[#050506] flex flex-col items-center justify-center p-6 select-none">
        {/* Warm subterranean candlelight & stone vignette */}
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 34%, rgba(184, 147, 94, 0.14) 0%, rgba(28, 22, 17, 0.35) 38%, rgba(5, 5, 6, 0.98) 78%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75 }}
          className="relative z-10 max-w-4xl w-full flex flex-col items-center text-center"
        >
          {/* Three Physical Ancient Doors Standing in the Mist */}
          <div className="flex items-end justify-center gap-3 sm:gap-8 mb-4 scale-90 sm:scale-100">
            <div className="opacity-70 translate-y-2">
              <AncientDoorIllustration
                doorId="title-1"
                title="Door of Ash"
                sigil="🜂"
                isChoice={false}
                isRevealed={false}
                isOpened={false}
                veiled={false}
                outcome={null}
              />
            </div>
            <div className="drop-shadow-[0_0_35px_rgba(212,175,106,0.22)]">
              <AncientDoorIllustration
                doorId="title-2"
                title="Door of Mirrors"
                sigil="🜄"
                isChoice={true}
                isRevealed={false}
                isOpened={false}
                veiled={false}
                outcome={null}
              />
            </div>
            <div className="opacity-70 translate-y-2">
              <AncientDoorIllustration
                doorId="title-3"
                title="Door of Bone"
                sigil="🜁"
                isChoice={false}
                isRevealed={false}
                isOpened={false}
                veiled={false}
                outcome={null}
              />
            </div>
          </div>

          <p className="font-display text-[11px] uppercase tracking-[0.42em] text-[#b8935e]">
            Subterranean Trial of Conditional Fate
          </p>

          <h1 className="mt-2 font-ornate text-4xl sm:text-6xl font-bold tracking-[0.12em] text-transparent bg-clip-text bg-gradient-to-b from-[#f3dfa8] via-[#d4af6a] to-[#785c3a] drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]">
            THE HOLLOW DOOR
          </h1>

          <div className="my-3 h-px w-56 bg-gradient-to-r from-transparent via-[#8c6d46] to-transparent" />

          <p className="font-lore text-xl sm:text-2xl italic text-[#c8beac] max-w-2xl leading-relaxed">
            “Behind one arch rests the Sanctuary Key. Behind the others wait cold ash, iron snares,
            and an apparition who weighs every hesitation of your lantern.”
          </p>

          {errorBanner && (
            <div className="mt-4 border border-[#992228] bg-[#240d0f] px-4 py-2 text-sm text-[#e06c75]">
              {errorBanner}
            </div>
          )}

          {/* Primary Carved Entry Seal */}
          <div className="mt-7 flex flex-col sm:flex-row items-center gap-4">
            <button
              disabled={busy}
              onClick={() => startNewRun(startLevelChoice)}
              className="ornate-corners border border-[#d4af6a] bg-gradient-to-b from-[#2e2315] to-[#16110b] hover:from-[#3f301d] hover:to-[#1f1810] px-10 py-3.5 font-display text-sm uppercase tracking-[0.26em] text-[#f3dfa8] shadow-[0_12px_40px_rgba(0,0,0,0.85)] transition"
            >
              {busy ? 'Unsealing Stone…' : 'Enter The Hollow'}
            </button>

            <button
              onClick={() => setShowCodex(true)}
              className="inline-flex items-center gap-2 border border-[#4a4138] bg-[#110f0e]/90 hover:border-[#9a784c] px-5 py-3.5 font-display text-xs uppercase tracking-[0.2em] text-[#b8ae9c] hover:text-[#eed6a1] transition"
            >
              <Compass className="w-4 h-4 text-[#b8935e]" />
              Astrolabe Codex
            </button>
          </div>

          {/* Subtle Roman Numeral Depth Inscriptions */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="font-display uppercase tracking-[0.2em] text-[#7d7466] mr-1">
              Descent Depth:
            </span>
            {[
              { lvl: 1, numeral: 'I', label: 'The Beginning' },
              { lvl: 2, numeral: 'II', label: 'Four Arches' },
              { lvl: 3, numeral: 'III', label: 'Moving Stone' },
              { lvl: 4, numeral: 'IV', label: 'First Blood' },
              { lvl: 5, numeral: 'V', label: 'The Bargain' },
            ].map((opt) => (
              <button
                key={opt.lvl}
                onClick={() => setStartLevelChoice(opt.lvl)}
                className={`px-3 py-1 border font-display tracking-wider transition ${
                  startLevelChoice === opt.lvl
                    ? 'border-[#b8935e] bg-[#241c12] text-[#f3dfa8]'
                    : 'border-[#29241f] bg-[#0c0b0a]/80 text-[#7d7466] hover:text-[#c8beac]'
                }`}
              >
                {opt.numeral} · {opt.label}
              </button>
            ))}
          </div>

          <div className="mt-7 font-mono text-[11px] tracking-wider text-[#6e6659]">
            WASD / ARROWS Walk Chamber &nbsp;·&nbsp; E Touch Doors & Relics &nbsp;·&nbsp; ESC Pause
          </div>
        </motion.div>

        {showCodex && <ProbabilityCodexModal onClose={() => setShowCodex(false)} />}
      </div>
    );
  }

  // ============================================================================
  // FULL-BLEED IN-GAME EXPERIENCE + MINIMAL DIEGETIC HUD
  // ============================================================================
  const inputLocked =
    showEncounterModal ||
    ghostModalMode !== null ||
    showCodex ||
    paused ||
    session.phase === 'combat' ||
    session.phase === 'game_over';

  const hpPct = Math.max(0, Math.min(100, (session.player.hp / session.player.max_hp) * 100));
  const stamPct = Math.max(
    0,
    Math.min(100, (session.player.stamina / session.player.max_stamina) * 100),
  );

  const equipBonusAtk = session.player.inventory
    .filter((i) => i.equipped || i.kind === 'relic')
    .reduce((acc, i) => acc + i.attack_bonus, 0);
  const equipBonusDef = session.player.inventory
    .filter((i) => i.equipped || i.kind === 'relic')
    .reduce((acc, i) => acc + i.defence_bonus, 0);

  const romanDepth =
    ROMAN_DEPTHS[session.level.level_number - 1] ?? String(session.level.level_number);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050506] select-none">
      {/* 1. Full-Screen Subterranean Phaser World */}
      <HollowCanvas
        session={session}
        inputLocked={inputLocked}
        onInteractDoor={handleInteractDoor}
        onInteractGhost={() => setGhostModalMode('whisper')}
        onInteractPickup={handleInteractPickup}
        onInteractStairs={handleNextLevel}
        onTogglePause={() => setPaused((p) => !p)}
      />

      {/* 2. Subtle Screen Edge Effect for Damage / Healing / Relics */}
      <AnimatePresence>
        {screenFlash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none fixed inset-0 z-20"
            style={{
              boxShadow:
                screenFlash === 'damage'
                  ? 'inset 0 0 110px rgba(153, 34, 40, 0.62)'
                  : 'inset 0 0 100px rgba(212, 175, 106, 0.34)',
            }}
          />
        )}
      </AnimatePresence>

      {/* 3. Souls-Inspired Dark Chapter Arrival Overlay (fades away cleanly) */}
      <AnimatePresence>
        {chapterBanner && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7 }}
            className="pointer-events-none fixed inset-x-0 top-24 z-20 flex flex-col items-center text-center"
          >
            <div className="px-12 py-3 bg-gradient-to-r from-transparent via-black/80 to-transparent">
              <div className="font-display text-xs uppercase tracking-[0.38em] text-[#b8935e]">
                Depth {ROMAN_DEPTHS[chapterBanner.num - 1] ?? chapterBanner.num}
              </div>
              <div className="font-display text-2xl sm:text-3xl tracking-[0.2em] text-[#f3dfa8] mt-0.5">
                {chapterBanner.name}
              </div>
              <div className="mx-auto mt-1.5 h-px w-48 bg-gradient-to-r from-transparent via-[#8c6d46] to-transparent" />
              <div className="font-lore italic text-sm text-[#a89f8d] mt-1">{chapterBanner.sub}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. Minimal Top-Left Diegetic Vitals (Never blocks environment) */}
      <div className="pointer-events-none fixed top-4 left-4 z-20 flex items-start gap-2.5">
        {/* Tarnished Bronze Rank Seal */}
        <div
          title={`Pilgrim Rank ${session.player.level} · Score ${session.player.score}`}
          className="pointer-events-auto w-9 h-9 rotate-45 border border-[#9a784c]/80 bg-[#0d0b0a]/90 flex items-center justify-center shadow-lg"
        >
          <span className="-rotate-45 font-display text-xs font-bold text-[#eed6a1]">
            {session.player.level}
          </span>
        </div>

        <div className="space-y-1.5 pt-0.5">
          {/* Tapered Crimson Vitality Bar */}
          <div className="flex items-center gap-2">
            <div className="w-40 sm:w-48 h-[7px] bg-[#090808]/90 border border-[#5e482d]/70 overflow-hidden shadow">
              <div
                className="h-full bg-gradient-to-r from-[#6e171c] via-[#992228] to-[#c4343b] transition-all duration-300"
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-[#c8beac]/80 drop-shadow">
              {session.player.hp}
            </span>
          </div>

          {/* Tapered Aged-Gold Endurance Bar */}
          <div className="flex items-center gap-2">
            <div className="w-32 sm:w-36 h-[5px] bg-[#090808]/90 border border-[#4a3d2d]/70 overflow-hidden shadow">
              <div
                className="h-full bg-gradient-to-r from-[#785c3a] to-[#d4af6a] transition-all duration-300"
                style={{ width: `${stamPct}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-[#a89f8d]/75 drop-shadow">
              {session.player.stamina}
            </span>
          </div>

          {/* Whisper-quiet combat & score etching */}
          <div className="flex items-center gap-2.5 font-mono text-[10px] text-[#a89f8d]/80 drop-shadow">
            <span className="flex items-center gap-0.5">
              <Sword className="w-2.5 h-2.5 text-[#b8935e]" />
              {session.player.attack + equipBonusAtk}
            </span>
            <span className="flex items-center gap-0.5">
              <Shield className="w-2.5 h-2.5 text-[#8c6d46]" />
              {session.player.defence + equipBonusDef}
            </span>
            <span className="text-[#d4af6a]/85">✦ {session.player.score}</span>
          </div>
        </div>
      </div>

      {/* 5. Minimal Top-Right Depth Inscription & Understated Controls */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-3">
        <div className="pointer-events-none hidden sm:block text-right">
          <div className="font-display text-[11px] tracking-[0.24em] text-[#d4af6a]/90 drop-shadow">
            DEPTH {romanDepth}
          </div>
          <div className="font-lore italic text-xs text-[#a89f8d]/80">
            {session.phase === 'resolved'
              ? 'Spiral Stair Unsealed'
              : session.level.name.replace(/^LEVEL \d+ — /, '')}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowCodex(true)}
            className="w-8 h-8 border border-[#4a4138]/70 bg-[#0b0a09]/80 text-[#a89f8d] hover:border-[#b8935e] hover:text-[#f3dfa8] flex items-center justify-center transition"
            title="Astrolabe Codex"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={toggleMute}
            className="w-8 h-8 border border-[#4a4138]/70 bg-[#0b0a09]/80 text-[#a89f8d] hover:border-[#b8935e] hover:text-[#f3dfa8] flex items-center justify-center transition"
            title={muted ? 'Unmute Ambience' : 'Mute Ambience'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#c4343b]" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setPaused((p) => !p)}
            className="w-8 h-8 border border-[#4a4138]/70 bg-[#0b0a09]/80 text-[#a89f8d] hover:border-[#b8935e] hover:text-[#f3dfa8] flex items-center justify-center transition"
            title="Pause (ESC)"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 6. Compact Bottom-Left Satchel Item Slots */}
      {session.player.inventory.length > 0 && (
        <div className="fixed bottom-4 left-4 z-20 flex items-center gap-1.5">
          {session.player.inventory.map((item) => {
            const symbol =
              item.kind === 'weapon' ? '⚔' : item.kind === 'consumable' ? '⚱' : '◈';
            return (
              <button
                key={item.id}
                disabled={busy}
                onClick={() => handleUseItem(item.id)}
                title={`${item.name} — ${item.description}${
                  item.kind === 'consumable' ? ` (Click: +${item.heal_amount} HP)` : ''
                }`}
                className={`group relative w-10 h-10 border flex flex-col items-center justify-center transition ${
                  item.equipped
                    ? 'border-[#d4af6a] bg-[#1f1912]/90 text-[#f3dfa8]'
                    : 'border-[#4a4138]/80 bg-[#0c0b0a]/85 text-[#c8beac] hover:border-[#b8935e]'
                }`}
              >
                <span className="text-sm leading-none">{symbol}</span>
                {item.kind === 'consumable' && (
                  <span className="font-mono text-[8px] text-[#d4af6a] mt-0.5">
                    +{item.heal_amount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 7. Ephemeral Diegetic Ghost Whisper (Fades cleanly, never a dashboard footer) */}
      <AnimatePresence>
        {whisperVisible && !inputLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.45 }}
            onClick={() => setWhisperVisible(false)}
            className="pointer-events-auto cursor-pointer fixed bottom-5 left-1/2 -translate-x-1/2 z-20 max-w-xl w-[90vw] px-6 py-2.5 bg-gradient-to-r from-transparent via-[#090808]/92 to-transparent text-center"
          >
            <p className="font-lore italic text-lg text-[#eed6a1]/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              “{session.ghost_line}”
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Notice */}
      {errorBanner && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 border border-[#992228] bg-[#1d0b0d]/95 px-4 py-1.5 text-xs text-[#e06c75] flex items-center gap-3 shadow-xl">
          <span>{errorBanner}</span>
          <button onClick={() => setErrorBanner(null)} className="underline text-[#f3dfa8]">
            Dismiss
          </button>
        </div>
      )}

      {/* Immersive In-World Overlays */}
      <AnimatePresence>
        {showEncounterModal && (
          <EncounterModal
            session={session}
            focusedDoorId={focusedDoorId}
            busy={busy}
            onClose={() => setShowEncounterModal(false)}
            onPickInitial={handlePickInitialDoor}
            onResolveFinal={handleResolveFinalDoor}
            onNextLevel={handleNextLevel}
            onOpenGhostMode={(m) => setGhostModalMode(m)}
          />
        )}
      </AnimatePresence>

      {session.phase === 'combat' && session.active_monster && (
        <MonsterArena session={session} busy={busy} onAction={handleCombatAction} />
      )}

      {ghostModalMode && (
        <GhostCommunionModal
          session={session}
          initialMode={ghostModalMode}
          onClose={() => setGhostModalMode(null)}
          onSessionUpdate={setSession}
        />
      )}

      {showCodex && <ProbabilityCodexModal onClose={() => setShowCodex(false)} />}

      {/* Pause Overlay */}
      {paused && session.phase !== 'game_over' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4">
          <div className="sanctum-slab ornate-corners w-full max-w-sm p-7 text-center space-y-5">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#9a784c]">
                Depth {romanDepth}
              </div>
              <h3 className="font-display text-2xl tracking-wider text-[#f3dfa8] mt-1">
                LANTERN RESTED
              </h3>
            </div>

            <div className="sanctum-inset p-3.5 font-mono text-xs text-[#a89f8d] space-y-1">
              <div>Depths Cleared: {session.player.floors_cleared}</div>
              <div>
                Held Vow: {session.player.stays_count} · Switched: {session.player.switches_count}
              </div>
              <div>Sanctuary Keys: {session.player.prizes_found}</div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => setPaused(false)}
                className="w-full border border-[#d4af6a] bg-[#261d12] hover:bg-[#362919] py-2.5 font-display text-xs uppercase tracking-[0.2em] text-[#f3dfa8] transition"
              >
                Lift Lantern
              </button>
              <button
                onClick={() => startNewRun(1)}
                className="w-full inline-flex items-center justify-center gap-1.5 border border-[#5e482d] bg-[#14110e] hover:border-[#b8935e] py-2.5 font-display text-xs uppercase tracking-[0.18em] text-[#c8beac] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Anew from Depth I
              </button>
              <button
                onClick={() => setSession(null)}
                className="w-full py-2 font-lore italic text-base text-[#8f8677] hover:text-[#e4dccb] transition"
              >
                Forsake Run & Return to Threshold
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Death / Extinguished Screen */}
      {session.phase === 'game_over' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-md p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="sanctum-slab ornate-corners w-full max-w-md p-8 text-center border-[#7f1d22]"
          >
            <p className="font-display text-[11px] uppercase tracking-[0.36em] text-[#c4343b]">
              Flame Extinguished
            </p>
            <h2 className="mt-2 font-display text-3xl tracking-widest text-[#f3dfa8]">
              CLAIMED BY THE HOLLOW
            </h2>
            <div className="mx-auto my-3 h-px w-40 bg-gradient-to-r from-transparent via-[#7f1d22] to-transparent" />
            <p className="font-lore text-base text-[#c8beac]">{session.round_summary}</p>
            <p className="mt-2 font-lore text-xl italic text-[#eed6a1]">
              “{session.ghost_line}”
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sanctum-inset p-4 font-mono text-xs text-left text-[#a89f8d]">
              <div>
                Score: <strong className="text-[#f3dfa8]">{session.player.score}</strong>
              </div>
              <div>
                Depths: <strong className="text-[#e4dccb]">{session.player.floors_cleared}</strong>
              </div>
              <div>
                Keys: <strong className="text-[#d4af6a]">{session.player.prizes_found}</strong>
              </div>
              <div>
                Slain: <strong className="text-[#e06c75]">{session.player.monsters_slain}</strong>
              </div>
              <div>
                Stayed: <strong className="text-[#e4dccb]">{session.player.stays_count}</strong>
              </div>
              <div>
                Switched: <strong className="text-[#e4dccb]">{session.player.switches_count}</strong>
              </div>
            </div>

            <button
              onClick={() => startNewRun(1)}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 border border-[#c4343b] bg-[#3b0d10] hover:bg-[#521216] py-3 font-display text-xs uppercase tracking-[0.22em] text-[#f3dfa8] transition"
            >
              <RotateCcw className="w-4 h-4" /> Awaken at Depth I
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
};
export default App;
