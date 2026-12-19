import React, { useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  Zap,
  Sword,
  Shield,
  Sparkles,
  Trophy,
  DoorOpen,
  Volume2,
  VolumeX,
  BarChart3,
  Pause,
  RotateCcw,
  Backpack,
  Eye,
} from 'lucide-react';
import { gameApi } from './api';
import {
  CombatActionType,
  GhostMode,
  PublicGameSession,
} from './types';
import { HollowCanvas, InteractTarget } from './game/HollowCanvas';
import { EncounterModal } from './components/EncounterModal';
import { MonsterArena } from './components/MonsterArena';
import { GhostCommunionModal } from './components/GhostCommunionModal';
import { ProbabilityCodexModal } from './components/ProbabilityCodexModal';
import { sfx } from './audio';

export const App: React.FC = () => {
  const [session, setSession] = useState<PublicGameSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [startLevelChoice, setStartLevelChoice] = useState(1);

  const [showEncounterModal, setShowEncounterModal] = useState(false);
  const [ghostModalMode, setGhostModalMode] = useState<GhostMode | null>(null);
  const [showCodex, setShowCodex] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [nearbyTarget, setNearbyTarget] = useState<InteractTarget | null>(null);

  const startNewRun = async (level = startLevelChoice) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const next = await gameApi.startSession(level);
      sfx.playGhostChime();
      setSession(next);
      setShowEncounterModal(false);
      setGhostModalMode(null);
      setPaused(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Backend unreachable. Ensure FastAPI is running on port 8000.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInteractDoor = useCallback(
    async (doorId: string) => {
      if (!session) return;
      sfx.playDoorStone();
      if (session.phase === 'pick_initial') {
        // Walking up to a specific door in Phaser and pressing E can open the trial modal
        // or immediately claim if player clicks inside modal — opening the modal lets them see all doors clearly!
        setShowEncounterModal(true);
      } else {
        setShowEncounterModal(true);
      }
      void doorId;
    },
    [session]
  );

  const handleInteractPickup = useCallback(
    async (pickupId: string) => {
      if (!session || busy) return;
      setBusy(true);
      try {
        const updated = await gameApi.collectPickup(session.session_id, pickupId);
        sfx.playRelicWin();
        setSession(updated);
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Interaction failed');
      } finally {
        setBusy(false);
      }
    },
    [session, busy]
  );

  const handlePickInitialDoor = async (doorId: string) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const updated = await gameApi.pickInitialDoor(session.session_id, doorId);
      setSession(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to pick door');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveFinalDoor = async (doorId: string) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const updated = await gameApi.resolveFinalDoor(session.session_id, doorId);
      if (updated.phase === 'combat') {
        sfx.playHit(true);
        setShowEncounterModal(false);
      } else if (
        updated.doors.find((d) => d.door_id === doorId)?.outcome === 'prize'
      ) {
        sfx.playRelicWin();
      }
      setSession(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to open door');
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
      sfx.playGhostChime();
      setSession(updated);
      setShowEncounterModal(false);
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

  // Title Screen
  if (!session) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center p-6 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(124,58,237,0.18),transparent_65%)]" />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 max-w-2xl w-full rounded-3xl border border-purple-900/50 bg-[#0c0b14]/90 p-8 sm:p-10 text-center shadow-[0_0_100px_rgba(109,40,217,0.25)]"
        >
          {/* Gothic Arch Emblem */}
          <div className="mx-auto mb-5 flex h-20 w-16 items-center justify-center rounded-t-full border-2 border-purple-500/70 bg-gradient-to-b from-purple-950/70 to-[#07070c] shadow-[0_0_30px_rgba(139,92,246,0.35)]">
            <span className="text-2xl text-purple-200">🜂</span>
          </div>

          <p className="text-xs uppercase tracking-[0.35em] text-purple-400 font-semibold">
            Psychological Probability Survival
          </p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-wider text-slate-100">
            THE HOLLOW DOOR
          </h1>
          <p className="mt-4 font-lore text-xl italic text-slate-300 max-w-xl mx-auto">
            “Behind one seal sleeps the Sanctuary Key. Behind the others wait ash, iron teeth, and a Ghost who counts your hesitations.”
          </p>

          {errorBanner && (
            <div className="mt-4 rounded-xl border border-red-800 bg-red-950/60 px-4 py-2.5 text-xs text-red-200">
              {errorBanner}
            </div>
          )}

          {/* Start Controls */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              disabled={busy}
              onClick={() => startNewRun(startLevelChoice)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-indigo-700 px-7 py-3.5 text-sm font-semibold uppercase tracking-widest text-white hover:from-purple-600 hover:to-indigo-600 transition shadow-lg shadow-purple-950/70"
            >
              <DoorOpen className="w-4 h-4" />
              {busy ? 'Unsealing...' : 'Enter The Hollow'}
            </button>

            <button
              onClick={() => setShowCodex(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-200 hover:border-purple-500 transition"
            >
              <BarChart3 className="w-4 h-4 text-purple-400" />
              Probability Codex
            </button>
          </div>

          {/* Chapter / Depth Selector */}
          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
            <span>Starting Depth:</span>
            {[
              { lvl: 1, label: '1 · Beginning' },
              { lvl: 2, label: '2 · Four Doors' },
              { lvl: 3, label: '3 · Moving Doors' },
              { lvl: 4, label: '4 · First Monster' },
              { lvl: 5, label: '5 · The Bargain' },
            ].map((opt) => (
              <button
                key={opt.lvl}
                onClick={() => setStartLevelChoice(opt.lvl)}
                className={`rounded-md px-2.5 py-1 border text-[11px] transition ${
                  startLevelChoice === opt.lvl
                    ? 'border-purple-500 bg-purple-950/70 text-purple-200 font-semibold'
                    : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="mt-7 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-400 border-t border-slate-800/80 pt-5">
            <div>
              <strong className="text-slate-200">WASD / Arrows</strong> · Walk
            </div>
            <div>
              <strong className="text-slate-200">E</strong> · Interact
            </div>
            <div>
              <strong className="text-slate-200">Mouse</strong> · Decisions
            </div>
            <div>
              <strong className="text-slate-200">ESC</strong> · Pause
            </div>
          </div>
        </motion.div>

        {showCodex && <ProbabilityCodexModal onClose={() => setShowCodex(false)} />}
      </div>
    );
  }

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
    Math.min(100, (session.player.stamina / session.player.max_stamina) * 100)
  );

  const equipBonusAtk = session.player.inventory
    .filter((i) => i.equipped || i.kind === 'relic')
    .reduce((acc, i) => acc + i.attack_bonus, 0);
  const equipBonusDef = session.player.inventory
    .filter((i) => i.equipped || i.kind === 'relic')
    .reduce((acc, i) => acc + i.defence_bonus, 0);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#07070b] text-slate-200 select-none overflow-hidden">
      {/* Top Dark-Fantasy HUD */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-3 border-b border-purple-950/60 bg-[#0b0a12]/95 px-4 py-2.5">
        {/* Level Title */}
        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-purple-800/60 bg-purple-950/50 px-2.5 py-1 font-display text-xs font-bold text-purple-200">
            DEPTH {session.level.level_number}
          </div>
          <div>
            <div className="font-display text-sm font-semibold text-slate-100 leading-tight">
              {session.level.name}
            </div>
            <div className="text-[11px] text-slate-400">{session.level.subtitle}</div>
          </div>
        </div>

        {/* Vitals & Stats */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Health */}
          <div className="w-32">
            <div className="flex items-center justify-between text-[11px] font-mono text-rose-300">
              <span className="flex items-center gap-1">
                <Heart className="w-3 h-3 fill-rose-500 text-rose-500" /> HP
              </span>
              <span>
                {session.player.hp}/{session.player.max_hp}
              </span>
            </div>
            <div className="mt-0.5 h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-300"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Stamina */}
          <div className="w-32">
            <div className="flex items-center justify-between text-[11px] font-mono text-sky-300">
              <span className="flex items-center gap-1">
                <Zap className="w-3 h-3 fill-sky-400 text-sky-400" /> STAM
              </span>
              <span>
                {session.player.stamina}/{session.player.max_stamina}
              </span>
            </div>
            <div className="mt-0.5 h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-sky-600 to-cyan-400 transition-all duration-300"
                style={{ width: `${stamPct}%` }}
              />
            </div>
          </div>

          {/* Combat & Score Pills */}
          <div className="hidden md:flex items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-mono">
            <span className="flex items-center gap-1 text-red-300" title="Effective Attack">
              <Sword className="w-3.5 h-3.5" /> {session.player.attack + equipBonusAtk}
            </span>
            <span className="text-slate-700">|</span>
            <span className="flex items-center gap-1 text-indigo-300" title="Effective Defence">
              <Shield className="w-3.5 h-3.5" /> {session.player.defence + equipBonusDef}
            </span>
            <span className="text-slate-700">|</span>
            <span className="flex items-center gap-1 text-amber-300" title="Score">
              <Trophy className="w-3.5 h-3.5" /> {session.player.score}
            </span>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowEncounterModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-700/70 bg-purple-900/50 px-3 py-1.5 text-xs font-semibold text-purple-100 hover:bg-purple-800/70 transition"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              {session.phase === 'resolved' ? 'Floor Cleared' : 'Doors Trial'}
            </button>

            <button
              onClick={() => setGhostModalMode('whisper')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-purple-200 hover:border-purple-500 transition"
              title="Commune with The Ghost"
            >
              <Eye className="w-3.5 h-3.5" /> Ghost
            </button>

            <button
              onClick={() => setShowCodex(true)}
              className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:text-purple-300 transition"
              title="Probability Codex"
            >
              <BarChart3 className="w-4 h-4" />
            </button>

            <button
              onClick={toggleMute}
              className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:text-white transition"
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setPaused((p) => !p)}
              className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:text-white transition"
              title="Pause (ESC)"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {errorBanner && (
        <div className="z-30 bg-red-950/90 border-b border-red-800 px-4 py-1.5 text-center text-xs text-red-200 flex items-center justify-center gap-3">
          <span>{errorBanner}</span>
          <button onClick={() => setErrorBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Walkable Phaser 3 Viewport */}
      <main className="relative flex-1 min-h-0 px-3 py-2 flex items-center justify-center">
        <HollowCanvas
          session={session}
          inputLocked={inputLocked}
          onInteractDoor={handleInteractDoor}
          onInteractGhost={() => setGhostModalMode('whisper')}
          onInteractPickup={handleInteractPickup}
          onInteractStairs={handleNextLevel}
          onTogglePause={() => setPaused((p) => !p)}
          onNearbyChange={setNearbyTarget}
        />

        {/* Mouse-accessible contextual prompt pill */}
        {nearbyTarget && !inputLocked && (
          <button
            onClick={() => {
              if (nearbyTarget.type === 'door') handleInteractDoor(nearbyTarget.id);
              else if (nearbyTarget.type === 'ghost') setGhostModalMode('whisper');
              else if (nearbyTarget.type === 'pickup') handleInteractPickup(nearbyTarget.id);
              else if (nearbyTarget.type === 'stairs') handleNextLevel();
            }}
            className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 rounded-full border border-purple-500/80 bg-[#0e0c1a]/95 px-5 py-2 text-xs font-semibold text-purple-100 shadow-lg hover:bg-purple-900/70 transition"
          >
            {nearbyTarget.label} (Click or Press E)
          </button>
        )}
      </main>

      {/* Bottom Ghost Whisper & Satchel Bar */}
      <footer className="z-20 border-t border-purple-950/60 bg-[#0b0a12]/95 px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        {/* Live Ghost Whisper */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
          <p className="font-lore text-base italic text-purple-100/90 truncate">
            “{session.ghost_line}”
          </p>
        </div>

        {/* Persistent Inventory Quick-Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-slate-400 shrink-0">
            <Backpack className="w-3.5 h-3.5" /> Satchel:
          </span>
          {session.player.inventory.map((item) => (
            <button
              key={item.id}
              disabled={busy}
              onClick={() => handleUseItem(item.id)}
              title={`${item.description}${
                item.kind === 'consumable' ? ' (Click to consume)' : ''
              }`}
              className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] transition ${
                item.equipped
                  ? 'border-amber-600/70 bg-amber-950/40 text-amber-200'
                  : item.kind === 'consumable'
                  ? 'border-purple-800/70 bg-purple-950/40 text-purple-200 hover:bg-purple-900/60'
                  : 'border-slate-800 bg-slate-900/70 text-slate-300'
              }`}
            >
              {item.name}
              {item.equipped && ' [Equipped]'}
              {item.kind === 'consumable' && ` (+${item.heal_amount} HP)`}
            </button>
          ))}
        </div>
      </footer>

      {/* Modals */}
      <AnimatePresence>
        {showEncounterModal && (
          <EncounterModal
            session={session}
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
        <MonsterArena
          session={session}
          busy={busy}
          onAction={handleCombatAction}
        />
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

      {/* Pause Modal */}
      {paused && session.phase !== 'game_over' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-purple-900/60 bg-[#0d0c16] p-6 text-center space-y-4">
            <h3 className="font-display text-2xl text-slate-100">THE HOLLOW PAUSED</h3>
            <div className="text-xs text-slate-400 space-y-1 font-mono">
              <div>Floors Cleared: {session.player.floors_cleared}</div>
              <div>
                Stays: {session.player.stays_count} · Switches:{' '}
                {session.player.switches_count}
              </div>
              <div>Character Rank: {session.player.level}</div>
            </div>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={() => setPaused(false)}
                className="w-full rounded-xl bg-purple-700 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-purple-600 transition"
              >
                Resume Exploration
              </button>
              <button
                onClick={() => startNewRun(1)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-200 hover:bg-slate-800 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restart from Depth 1
              </button>
              <button
                onClick={() => setSession(null)}
                className="w-full rounded-xl border border-slate-800 py-2 text-xs text-slate-400 hover:text-white transition"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over / Death Screen */}
      {session.phase === 'game_over' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md rounded-2xl border border-red-900/70 bg-[#110a10] p-7 text-center shadow-[0_0_90px_rgba(220,38,38,0.3)]"
          >
            <p className="text-xs uppercase tracking-[0.3em] text-red-400">
              Lantern Extinguished
            </p>
            <h2 className="mt-2 font-display text-3xl text-slate-100">
              CLAIMED BY THE HOLLOW
            </h2>
            <p className="mt-3 text-sm text-slate-300">{session.round_summary}</p>
            <p className="mt-2 font-lore text-lg italic text-purple-200/90">
              “{session.ghost_line}”
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-black/50 p-4 font-mono text-xs text-left">
              <div>Final Score: <strong className="text-amber-300">{session.player.score}</strong></div>
              <div>Depths Cleared: <strong className="text-white">{session.player.floors_cleared}</strong></div>
              <div>Keys Found: <strong className="text-emerald-300">{session.player.prizes_found}</strong></div>
              <div>Monsters Slain: <strong className="text-red-300">{session.player.monsters_slain}</strong></div>
              <div>Stayed: <strong className="text-slate-200">{session.player.stays_count}</strong></div>
              <div>Switched: <strong className="text-slate-200">{session.player.switches_count}</strong></div>
            </div>

            <button
              onClick={() => startNewRun(1)}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 py-3 text-xs font-semibold uppercase tracking-widest text-white hover:bg-red-600 transition"
            >
              <RotateCcw className="w-4 h-4" /> Begin Another Descent
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
};
export default App;
