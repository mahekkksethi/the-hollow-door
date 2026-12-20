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
  Flame,
  Skull,
  Sparkles,
  X,
} from 'lucide-react';
import { gameApi } from './api';
import { CombatActionType, GameModeType, GhostMode, PublicGameSession } from './types';
import { HollowCanvas } from './game/HollowCanvas';
import { EncounterModal } from './components/EncounterModal';
import { MonsterArena } from './components/MonsterArena';
import { GhostCommunionModal } from './components/GhostCommunionModal';
import { ProbabilityCodexModal } from './components/ProbabilityCodexModal';
import { MonsterIllustration } from './components/SanctumArt';
import { sfx } from './audio';

const ROMAN_DEPTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export const App: React.FC = () => {
  const [session, setSession] = useState<PublicGameSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameModeType>('descent');
  const [startLevelChoice, setStartLevelChoice] = useState(1);
  const [showBestiary, setShowBestiary] = useState(false);

  const [showEncounterModal, setShowEncounterModal] = useState(false);
  const [focusedDoorId, setFocusedDoorId] = useState<string | null>(null);
  const [ghostModalMode, setGhostModalMode] = useState<GhostMode | null>(null);
  const [showCodex, setShowCodex] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);

  const [screenFlash, setScreenFlash] = useState<'damage' | 'boon' | null>(null);
  const [whisperVisible, setWhisperVisible] = useState(false);
  const [chapterBanner, setChapterBanner] = useState<{ num: number; name: string; sub: string } | null>(
    null,
  );

  const prevHpRef = useRef<number | null>(null);
  const prevLevelRef = useRef<number | null>(null);
  const prevGhostLineRef = useRef<string>('');

  useEffect(() => {
    if (!session) {
      prevHpRef.current = null;
      prevLevelRef.current = null;
      return;
    }

    if (prevHpRef.current !== null) {
      if (session.player.hp < prevHpRef.current) {
        setScreenFlash('damage');
        const t = setTimeout(() => setScreenFlash(null), 500);
        prevHpRef.current = session.player.hp;
        return () => clearTimeout(t);
      } else if (session.player.hp > prevHpRef.current) {
        setScreenFlash('boon');
        const t = setTimeout(() => setScreenFlash(null), 550);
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
      const t = setTimeout(() => setChapterBanner(null), 2400);
      return () => clearTimeout(t);
    }
  }, [session?.level.level_number]);

  useEffect(() => {
    if (!session?.ghost_line) return;
    if (prevGhostLineRef.current !== session.ghost_line) {
      prevGhostLineRef.current = session.ghost_line;
      setWhisperVisible(true);
      const t = setTimeout(() => setWhisperVisible(false), 5200);
      return () => clearTimeout(t);
    }
  }, [session?.ghost_line]);

  const startNewRun = async (level = startLevelChoice, mode: GameModeType = selectedMode) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      sfx.startAmbience();
      const next = await gameApi.startSession(level, mode);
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
        setTimeout(() => setScreenFlash(null), 450);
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
        setTimeout(() => setScreenFlash(null), 500);
        setShowEncounterModal(false);
      } else if (openedOutcome === 'prize') {
        sfx.playRelicWin();
        setScreenFlash('boon');
        setTimeout(() => setScreenFlash(null), 650);
      } else if (openedOutcome === 'trap') {
        sfx.playHit(false);
        setScreenFlash('damage');
        setTimeout(() => setScreenFlash(null), 500);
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
        setTimeout(() => setScreenFlash(null), 600);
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
  // CINEMATIC PAINTED LANDING ENVIRONMENT WITH 3 PLAYABLE MODES + BESTIARY
  // ============================================================================
  if (!session) {
    return (
      <div className="relative h-screen w-screen overflow-y-auto bg-[#050506] flex flex-col items-center justify-between p-5 sm:p-8 select-none">
        {/* Painted Underground Cathedral Panorama with Slow Cinematic Motion */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <motion.img
            src="/art/title_sanctum.png"
            alt="The Hollow Sanctum"
            animate={{ scale: [1.02, 1.08, 1.02] }}
            transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
            className="w-full h-full object-cover opacity-55"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,5,6,0.55) 0%, rgba(5,5,6,0.35) 38%, rgba(5,5,6,0.88) 78%, rgba(5,5,6,0.98) 100%)',
            }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(3,3,4,0.88)_100%)]" />
        </div>

        {/* Top Utility Strip: Bestiary & Probability Lab */}
        <div className="relative z-10 w-full max-w-5xl flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#d4af6a]/90">
            Phaser 3 · Gemini AI · Monty Hall Roguelike
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowBestiary(true)}
              className="inline-flex items-center gap-1.5 border border-[#785c3a]/80 bg-[#0d0b0a]/85 hover:border-[#f3dfa8] px-3.5 py-1.5 font-display text-xs uppercase tracking-wider text-[#eed6a1] transition"
            >
              <Skull className="w-3.5 h-3.5 text-[#c4343b]" /> Bestiary
            </button>
            <button
              onClick={() => setShowCodex(true)}
              className="inline-flex items-center gap-1.5 border border-[#785c3a]/80 bg-[#0d0b0a]/85 hover:border-[#f3dfa8] px-3.5 py-1.5 font-display text-xs uppercase tracking-wider text-[#eed6a1] transition"
            >
              <Compass className="w-3.5 h-3.5 text-[#d4af6a]" /> Odds Lab
            </button>
          </div>
        </div>

        {/* Center Hero Title & Mode Selector Cards */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="relative z-10 max-w-4xl w-full flex flex-col items-center text-center my-auto py-4"
        >
          <h1 className="font-ornate text-4xl sm:text-6xl md:text-7xl font-bold tracking-[0.12em] text-transparent bg-clip-text bg-gradient-to-b from-[#fff3d1] via-[#e2be78] to-[#8c6d46] drop-shadow-[0_8px_30px_rgba(0,0,0,0.95)]">
            THE HOLLOW DOOR
          </h1>

          <p className="mt-2 font-lore text-lg sm:text-xl italic text-[#e4dccb] max-w-xl drop-shadow">
            1 door hides the Key. The others unleash starving beasts. Use probability, parries, and
            the Ghost’s riddles to survive.
          </p>

          {errorBanner && (
            <div className="mt-3 border border-[#b83239] bg-[#240d0f] px-4 py-2 text-xs text-[#fca5a5]">
              {errorBanner}
            </div>
          )}

          {/* 3 Intuitive Game Mode Cards */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5 w-full text-left">
            {(
              [
                {
                  id: 'explore',
                  icon: Flame,
                  badge: 'Chill · No Death',
                  title: 'Explore Mode',
                  desc: 'Roam the sanctum freely, practice doors & riddles, auto-revive on defeat.',
                  defaultLvl: 1,
                },
                {
                  id: 'descent',
                  icon: Sparkles,
                  badge: 'Recommended',
                  title: 'Survival Descent',
                  desc: 'Full roguelike run from Depth I: scavenge gear, outsmart odds & slay beasts.',
                  defaultLvl: startLevelChoice,
                },
                {
                  id: 'gauntlet',
                  icon: Skull,
                  badge: 'Hard · Action',
                  title: 'Boss Gauntlet',
                  desc: 'Start armed with a Silver Rapier against Moving Doors & Weeping Sentinels.',
                  defaultLvl: 3,
                },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedMode(m.id);
                    if (m.id === 'gauntlet' && startLevelChoice < 3) setStartLevelChoice(3);
                    if (m.id === 'explore') setStartLevelChoice(1);
                  }}
                  className={`p-4 border backdrop-blur-md transition flex flex-col justify-between ${
                    active
                      ? 'border-[#f3dfa8] bg-[#1f1810]/92 shadow-[0_0_30px_rgba(212,175,106,0.25)] scale-[1.02]'
                      : 'border-[#4a4138]/80 bg-[#0d0b0a]/85 hover:border-[#9a784c]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                      <span className={active ? 'text-[#f3dfa8]' : 'text-[#a89f8d]'}>
                        {m.badge}
                      </span>
                      <Icon
                        className={`w-4 h-4 ${
                          m.id === 'gauntlet' ? 'text-[#ef4444]' : 'text-[#d4af6a]'
                        }`}
                      />
                    </div>
                    <div className="mt-1.5 font-display text-base font-bold text-[#f3dfa8]">
                      {m.title}
                    </div>
                    <p className="mt-1 font-sans text-xs text-[#c8beac] leading-relaxed">
                      {m.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Launch Button + Starting Depth Pills */}
          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              disabled={busy}
              onClick={() =>
                startNewRun(selectedMode === 'gauntlet' ? Math.max(3, startLevelChoice) : startLevelChoice, selectedMode)
              }
              className="ornate-corners border-2 border-[#f3dfa8] bg-gradient-to-b from-[#3d2e18] to-[#1c140b] hover:from-[#523e21] hover:to-[#291e10] px-12 py-3.5 font-display text-sm font-bold uppercase tracking-[0.26em] text-[#fff3d1] shadow-[0_14px_45px_rgba(0,0,0,0.95)] transition"
            >
              {busy
                ? 'Opening Sanctum…'
                : selectedMode === 'explore'
                ? 'Start Free Explore'
                : selectedMode === 'gauntlet'
                ? 'Enter Boss Gauntlet'
                : 'Begin Survival Run'}
            </button>

            {selectedMode === 'descent' && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
                <span className="font-mono text-[#a89f8d] mr-1">Start Floor:</span>
                {[
                  { lvl: 1, label: '1 · 3 Doors' },
                  { lvl: 2, label: '2 · 4 Doors' },
                  { lvl: 3, label: '3 · Moving Doors' },
                  { lvl: 4, label: '4 · Gauntlet' },
                  { lvl: 5, label: '5 · Blood Pacts' },
                ].map((opt) => (
                  <button
                    key={opt.lvl}
                    onClick={() => setStartLevelChoice(opt.lvl)}
                    className={`px-2.5 py-0.5 border font-mono transition ${
                      startLevelChoice === opt.lvl
                        ? 'border-[#d4af6a] bg-[#261d12] text-[#f3dfa8]'
                        : 'border-[#2e2822] bg-[#0c0b0a]/85 text-[#8f8677] hover:text-[#e4dccb]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </motion.div>

        {/* Bottom 3-Icon Quick Controls Strip */}
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-5 font-mono text-xs text-[#c8beac]/85 bg-black/55 px-5 py-2 border border-[#342e28]/80">
          <span>
            <strong className="text-[#f3dfa8]">WASD / Arrows</strong> Walk
          </span>
          <span>·</span>
          <span>
            <strong className="text-[#f3dfa8]">E / Click</strong> Open Doors & Chests
          </span>
          <span>·</span>
          <span>
            <strong className="text-[#f3dfa8]">ESC</strong> Pause
          </span>
        </div>

        {/* Bestiary Showcase Modal */}
        {showBestiary && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="sanctum-slab ornate-corners max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b bronze-hairline pb-3">
                <h3 className="font-display text-xl text-[#f3dfa8]">
                  Horrors Behind False Doors
                </h3>
                <button
                  onClick={() => setShowBestiary(false)}
                  className="border border-[#4a4138] p-1.5 text-[#a89f8d] hover:text-[#f3dfa8]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-center">
                {(
                  [
                    {
                      id: 'stalker',
                      name: 'Hollow Stalker',
                      depth: 'Depth I+',
                      tip: 'Fast bone-hound. Parry its Heavy Cleave!',
                    },
                    {
                      id: 'sentinel',
                      name: 'Weeping Sentinel',
                      depth: 'Depth II+',
                      tip: 'High armor knight. Crack DEF via Riposte.',
                    },
                    {
                      id: 'choir',
                      name: 'Choir of Teeth',
                      depth: 'Depth IV+',
                      tip: 'Drains Stamina with Abyssal Howls.',
                    },
                    {
                      id: 'warden',
                      name: 'Abyssal Warden',
                      depth: 'Depth V+',
                      tip: 'Lethal executioner of the Deep Hollow.',
                    },
                  ] as const
                ).map((b) => (
                  <div
                    key={b.id}
                    className="sanctum-inset p-3 flex flex-col items-center justify-between"
                  >
                    <MonsterIllustration silhouette={b.id} />
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[#d4af6a]">
                        {b.depth}
                      </span>
                      <div className="font-display text-sm font-bold text-[#f3dfa8] mt-0.5">
                        {b.name}
                      </div>
                      <p className="font-sans text-xs text-[#a89f8d] mt-1">{b.tip}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}

        {showCodex && <ProbabilityCodexModal onClose={() => setShowCodex(false)} />}
      </div>
    );
  }

  // ============================================================================
  // IN-GAME EXPERIENCE WITH INTUITIVE VISUAL GUIDANCE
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

  const hasUnlootedChest = session.pickups.some((p) => p.kind === 'chest' && !p.collected);
  const stepGuideText =
    session.phase === 'resolved'
      ? '★ Walk onto the Glowing Center Stairs [E] for Next Depth!'
      : session.phase === 'decide_stay_switch'
      ? 'Click any North Door [E] to Stay or Switch!'
      : hasUnlootedChest
      ? 'Loot the Right Chest [E], then Walk Up to Any North Door [E]'
      : 'Walk Up the Steps & Touch Any North Door [E]';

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

      {/* 2. Damage / Heal Vignette Flash */}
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
                  ? 'inset 0 0 110px rgba(184, 50, 57, 0.65)'
                  : 'inset 0 0 100px rgba(243, 223, 168, 0.36)',
            }}
          />
        )}
      </AnimatePresence>

      {/* 3. Top-Center 1-Line Intuitive Objective Pill (Clickable shortcut too!) */}
      {!inputLocked && (
        <button
          onClick={() => {
            if (session.phase === 'resolved') handleNextLevel();
            else setShowEncounterModal(true);
          }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 border border-[#8c6d46]/75 bg-[#0c0b0a]/90 hover:border-[#f3dfa8] font-sans text-xs font-medium text-[#f3dfa8] shadow-lg transition whitespace-nowrap"
        >
          {stepGuideText}
        </button>
      )}

      {/* 4. Chapter Arrival Banner */}
      <AnimatePresence>
        {chapterBanner && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
            className="pointer-events-none fixed inset-x-0 top-20 z-20 flex flex-col items-center text-center"
          >
            <div className="px-10 py-2.5 bg-gradient-to-r from-transparent via-black/85 to-transparent">
              <div className="font-display text-xl sm:text-2xl tracking-[0.18em] text-[#f3dfa8]">
                DEPTH {ROMAN_DEPTHS[chapterBanner.num - 1] ?? chapterBanner.num} ·{' '}
                {chapterBanner.name}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 5. Minimal Top-Left Vitals */}
      <div className="pointer-events-none fixed top-4 left-4 z-20 flex items-start gap-2.5">
        <div
          title={`Rank ${session.player.level} · Score ${session.player.score}`}
          className="pointer-events-auto w-9 h-9 rotate-45 border border-[#b8935e] bg-[#0d0b0a]/90 flex items-center justify-center shadow-lg"
        >
          <span className="-rotate-45 font-display text-xs font-bold text-[#f3dfa8]">
            {session.player.level}
          </span>
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center gap-2">
            <div className="w-36 sm:w-44 h-[7px] bg-[#090808]/90 border border-[#5e482d] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#7f1d22] to-[#ef4444] transition-all duration-300"
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-[#e4dccb]">HP {session.player.hp}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-28 sm:w-32 h-[5px] bg-[#090808]/90 border border-[#4a3d2d] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#8c6d46] to-[#eed6a1] transition-all duration-300"
                style={{ width: `${stamPct}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-[#a89f8d]">ST {session.player.stamina}</span>
          </div>

          <div className="flex items-center gap-2.5 font-mono text-[10px] text-[#c8beac]/85">
            <span className="flex items-center gap-0.5">
              <Sword className="w-2.5 h-2.5 text-[#d4af6a]" />
              {session.player.attack + equipBonusAtk}
            </span>
            <span className="flex items-center gap-0.5">
              <Shield className="w-2.5 h-2.5 text-[#b8935e]" />
              {session.player.defence + equipBonusDef}
            </span>
            {session.game_mode === 'explore' && (
              <span className="text-[#86efac] uppercase">Explore</span>
            )}
          </div>
        </div>
      </div>

      {/* 6. Minimal Top-Right Controls */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <span className="hidden md:inline font-display text-xs tracking-[0.2em] text-[#d4af6a] mr-1">
          DEPTH {romanDepth}
        </span>
        <button
          onClick={() => setShowCodex(true)}
          className="w-8 h-8 border border-[#4a4138] bg-[#0b0a09]/85 text-[#c8beac] hover:border-[#f3dfa8] flex items-center justify-center transition"
          title="Odds Simulator"
        >
          <Compass className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={toggleMute}
          className="w-8 h-8 border border-[#4a4138] bg-[#0b0a09]/85 text-[#c8beac] hover:border-[#f3dfa8] flex items-center justify-center transition"
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-[#ef4444]" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => setPaused((p) => !p)}
          className="w-8 h-8 border border-[#4a4138] bg-[#0b0a09]/85 text-[#c8beac] hover:border-[#f3dfa8] flex items-center justify-center transition"
          title="Pause (ESC)"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 7. Bottom-Left Satchel Slots with Clear Labels */}
      {session.player.inventory.length > 0 && (
        <div className="fixed bottom-4 left-4 z-20 flex items-center gap-1.5">
          {session.player.inventory.map((item) => {
            const symbol =
              item.kind === 'weapon' ? '⚔' : item.kind === 'consumable' ? '🧪' : '🛡';
            return (
              <button
                key={item.id}
                disabled={busy}
                onClick={() => handleUseItem(item.id)}
                title={`${item.name} — ${item.description}`}
                className={`px-2.5 py-1.5 border flex items-center gap-1.5 text-xs transition ${
                  item.equipped
                    ? 'border-[#d4af6a] bg-[#1f1912]/90 text-[#f3dfa8]'
                    : 'border-[#4a4138] bg-[#0c0b0a]/90 text-[#e4dccb] hover:border-[#f3dfa8]'
                }`}
              >
                <span>{symbol}</span>
                <span className="font-sans text-[11px] font-medium">
                  {item.kind === 'consumable' ? `Heal +${item.heal_amount}` : item.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 8. Short Ghost Toast */}
      <AnimatePresence>
        {whisperVisible && !inputLocked && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onClick={() => setWhisperVisible(false)}
            className="pointer-events-auto cursor-pointer fixed bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-lg px-5 py-2 bg-black/85 border border-[#4a4138]/70 text-center"
          >
            <p className="font-lore italic text-base text-[#f3dfa8]">“{session.ghost_line}”</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Notice */}
      {errorBanner && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 border border-[#b83239] bg-[#1d0b0d] px-4 py-1.5 text-xs text-[#fca5a5] flex items-center gap-3">
          <span>{errorBanner}</span>
          <button onClick={() => setErrorBanner(null)} className="underline text-[#f3dfa8]">
            OK
          </button>
        </div>
      )}

      {/* Modals */}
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

      {/* Pause Menu */}
      {paused && session.phase !== 'game_over' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="sanctum-slab ornate-corners w-full max-w-sm p-6 text-center space-y-4">
            <h3 className="font-display text-2xl text-[#f3dfa8]">PAUSED</h3>
            <div className="sanctum-inset p-3 font-mono text-xs text-[#c8beac] space-y-1">
              <div>Mode: {(session.game_mode ?? 'descent').toUpperCase()}</div>
              <div>Floors Cleared: {session.player.floors_cleared}</div>
              <div>Keys Found: {session.player.prizes_found}</div>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => setPaused(false)}
                className="w-full border border-[#f3dfa8] bg-[#2c2113] py-2.5 font-display text-xs uppercase tracking-widest text-[#f3dfa8]"
              >
                Resume
              </button>
              <button
                onClick={() => startNewRun(1, session.game_mode ?? 'descent')}
                className="w-full inline-flex items-center justify-center gap-1.5 border border-[#5e482d] bg-[#14110e] py-2.5 font-display text-xs uppercase tracking-wider text-[#c8beac]"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restart Run
              </button>
              <button
                onClick={() => setSession(null)}
                className="w-full py-2 font-sans text-xs text-[#a89f8d] hover:text-[#f3dfa8]"
              >
                Back to Main Menu & Modes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over */}
      {session.phase === 'game_over' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-md p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="sanctum-slab ornate-corners w-full max-w-md p-7 text-center border-[#992228]"
          >
            <h2 className="font-display text-3xl text-[#f3dfa8]">YOU FELL IN THE HOLLOW</h2>
            <p className="mt-2 font-sans text-sm text-[#c8beac]">{session.round_summary}</p>

            <div className="mt-4 grid grid-cols-2 gap-2 sanctum-inset p-3.5 font-mono text-xs text-left text-[#c8beac]">
              <div>Score: {session.player.score}</div>
              <div>Floors: {session.player.floors_cleared}</div>
              <div>Keys: {session.player.prizes_found}</div>
              <div>Beasts Slain: {session.player.monsters_slain}</div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={() => startNewRun(1, selectedMode)}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#f3dfa8] bg-[#3b1216] hover:bg-[#52181e] py-3 font-display text-xs font-bold uppercase tracking-widest text-[#f3dfa8]"
              >
                <RotateCcw className="w-4 h-4" /> Try Again
              </button>
              <button
                onClick={() => setSession(null)}
                className="w-full py-2 font-sans text-xs text-[#a89f8d] hover:text-[#f3dfa8]"
              >
                Switch to Explore Mode (No Death)
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
export default App;
