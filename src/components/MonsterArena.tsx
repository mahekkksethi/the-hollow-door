import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sword, Shield, Footprints, FlaskConical, AlertTriangle } from 'lucide-react';
import { CombatActionType, PublicGameSession } from '../types';
import { sfx } from '../audio';
import { MonsterIllustration } from './SanctumArt';

interface MonsterArenaProps {
  session: PublicGameSession;
  busy: boolean;
  onAction: (action: CombatActionType, itemId?: string) => void;
}

export const MonsterArena: React.FC<MonsterArenaProps> = ({
  session,
  busy,
  onAction,
}) => {
  const [shake, setShake] = useState(false);
  const [slashFlash, setSlashFlash] = useState(false);
  const [floatingTag, setFloatingTag] = useState<{ text: string; tone: 'dmg' | 'parry' | 'heal' } | null>(
    null,
  );
  const prevMonsterHpRef = useRef<number | null>(null);

  const monster = session.active_monster;

  useEffect(() => {
    if (!monster) {
      prevMonsterHpRef.current = null;
      return;
    }
    if (prevMonsterHpRef.current !== null && monster.hp < prevMonsterHpRef.current) {
      const diff = prevMonsterHpRef.current - monster.hp;
      const lastLog = session.combat_log[session.combat_log.length - 2] ?? '';
      const isParry = lastLog.includes('IRON PARRY');
      setFloatingTag({
        text: isParry ? `⚡ PARRIED! -${diff}` : `-${diff} HP!`,
        tone: isParry ? 'parry' : 'dmg',
      });
      const t = setTimeout(() => setFloatingTag(null), 950);
      prevMonsterHpRef.current = monster.hp;
      return () => clearTimeout(t);
    }
    prevMonsterHpRef.current = monster.hp;
  }, [monster?.hp, session.combat_log]);

  if (!monster) return null;

  const consumables = session.player.inventory.filter((i) => i.kind === 'consumable');
  const monsterHpPct = Math.max(0, Math.min(100, (monster.hp / monster.max_hp) * 100));
  const playerHpPct = Math.max(
    0,
    Math.min(100, (session.player.hp / session.player.max_hp) * 100),
  );
  const playerStamPct = Math.max(
    0,
    Math.min(100, (session.player.stamina / session.player.max_stamina) * 100),
  );

  const isHeavyCleave = monster.intent.includes('LETHAL CLEAVE');

  const triggerAction = (action: CombatActionType, itemId?: string) => {
    if (action === 'attack') {
      sfx.playHit(true);
      setShake(true);
      setSlashFlash(true);
      setTimeout(() => setShake(false), 260);
      setTimeout(() => setSlashFlash(false), 180);
    } else if (action === 'use_item') {
      sfx.playRelicWin();
      setFloatingTag({ text: '+HEALED!', tone: 'heal' });
      setTimeout(() => setFloatingTag(null), 900);
    } else {
      sfx.playHit(false);
    }
    onAction(action, itemId);
  };

  const latestActionLine =
    session.combat_log.length > 0
      ? session.combat_log[session.combat_log.length - 1]
      : `${monster.name} blocks the threshold!`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 backdrop-blur-sm p-3 sm:p-5">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="sanctum-slab ornate-corners stone-grain relative w-full max-w-xl p-5 sm:p-6 border-[#7f1d22]/80"
      >
        {/* Boss Title + Painted Portrait */}
        <div className="flex flex-col items-center text-center">
          <h2 className="font-display text-2xl sm:text-3xl tracking-wider text-[#f3dfa8]">
            {monster.name}
          </h2>
          <p className="font-lore italic text-sm text-[#a89f8d]">{monster.title}</p>

          <motion.div
            animate={shake ? { x: [-12, 12, -8, 8, 0] } : { y: [0, -5, 0] }}
            transition={
              shake
                ? { duration: 0.25 }
                : { duration: 3.0, repeat: Infinity, ease: 'easeInOut' }
            }
            className="relative my-2 flex items-center justify-center"
          >
            <MonsterIllustration silhouette={monster.silhouette} />

            {slashFlash && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                <div className="w-44 h-1 bg-[#f3dfa8] -rotate-45 shadow-[0_0_28px_#f3dfa8]" />
              </div>
            )}

            <AnimatePresence>
              {floatingTag && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.9 }}
                  animate={{ opacity: 1, y: -18, scale: 1.08 }}
                  exit={{ opacity: 0 }}
                  className={`pointer-events-none absolute top-4 z-30 px-3 py-1 font-display text-sm font-bold tracking-wider shadow-lg ${
                    floatingTag.tone === 'parry'
                      ? 'bg-[#2c2112] border border-[#f3dfa8] text-[#f3dfa8]'
                      : floatingTag.tone === 'heal'
                      ? 'bg-[#132618] border border-[#86efac] text-[#bbf7d0]'
                      : 'bg-[#2b0c0f] border border-[#ef4444] text-[#fca5a5]'
                  }`}
                >
                  {floatingTag.text}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Boss HP Bar */}
          <div className="w-full max-w-md">
            <div className="flex justify-between font-mono text-xs text-[#e4dccb] mb-1">
              <span>ENEMY HP</span>
              <span>
                {monster.hp} / {monster.max_hp}
              </span>
            </div>
            <div className="h-3 w-full bg-[#090808] border border-[#5e482d] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#6e171c] via-[#b83239] to-[#ef4444] transition-all duration-300"
                style={{ width: `${monsterHpPct}%` }}
              />
            </div>
          </div>

          {/* Instant 1-Glance Enemy Telegraph Banner */}
          <div
            className={`mt-3 w-full max-w-md px-3.5 py-2 border text-xs font-display tracking-wider uppercase flex items-center justify-center gap-2 ${
              isHeavyCleave
                ? 'border-[#f3dfa8] bg-[#2b1510] text-[#f3dfa8] animate-pulse'
                : 'border-[#4a4138] bg-[#12100e] text-[#c8beac]'
            }`}
          >
            {isHeavyCleave ? (
              <>
                <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0" />
                <span>Heavy Attack Next! Click PARRY to Block & Counter!</span>
              </>
            ) : (
              <span>Opening Spotted — Safe to ATTACK!</span>
            )}
          </div>
        </div>

        {/* Player Vitals */}
        <div className="mt-4 grid grid-cols-2 gap-3 sanctum-inset p-3">
          <div>
            <div className="flex justify-between font-mono text-[11px] text-[#e4dccb] mb-1">
              <span>YOUR HP</span>
              <span>
                {session.player.hp}/{session.player.max_hp}
              </span>
            </div>
            <div className="h-2 bg-[#080707] border border-[#3d3226] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#7f1d22] to-[#ef4444] transition-all"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-mono text-[11px] text-[#e4dccb] mb-1">
              <span>STAMINA</span>
              <span>
                {session.player.stamina}/{session.player.max_stamina}
              </span>
            </div>
            <div className="h-2 bg-[#080707] border border-[#3d3226] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#8c6d46] to-[#eed6a1] transition-all"
                style={{ width: `${playerStamPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* 3 Crystal-Clear Combat Buttons */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <button
            disabled={busy}
            onClick={() => triggerAction('attack')}
            className="flex flex-col items-center border border-[#b83239] bg-[#260d10] hover:bg-[#381317] p-3 text-[#f3dfa8] transition"
          >
            <Sword className="w-5 h-5 mb-1 text-[#f28b92]" />
            <span className="font-display text-xs font-bold uppercase tracking-wider">Attack</span>
            <span className="font-mono text-[10px] text-[#c8beac] mt-0.5">Deal Damage</span>
          </button>

          <button
            disabled={busy}
            onClick={() => triggerAction('defend')}
            className={`flex flex-col items-center border p-3 transition ${
              isHeavyCleave
                ? 'border-[#f3dfa8] bg-[#362814] text-[#f3dfa8] shadow-[0_0_24px_rgba(243,223,168,0.35)] scale-[1.03]'
                : 'border-[#8c6d46] bg-[#181410] hover:bg-[#262019] text-[#e4dccb]'
            }`}
          >
            <Shield className="w-5 h-5 mb-1 text-[#eed6a1]" />
            <span className="font-display text-xs font-bold uppercase tracking-wider">
              {isHeavyCleave ? '★ Parry!' : 'Defend'}
            </span>
            <span className="font-mono text-[10px] text-[#c8beac] mt-0.5">
              {isHeavyCleave ? 'Counter +18 Stam' : 'Block +18 Stam'}
            </span>
          </button>

          <button
            disabled={busy}
            onClick={() => triggerAction('run')}
            className="flex flex-col items-center border border-[#5e482d] bg-[#14110e] hover:bg-[#211b15] p-3 text-[#d4af6a] transition"
          >
            <Footprints className="w-5 h-5 mb-1 text-[#b8935e]" />
            <span className="font-display text-xs font-bold uppercase tracking-wider">
              Escape ({Math.round(monster.escape_probability * 100)}%)
            </span>
            <span className="font-mono text-[10px] text-[#a89f8d] mt-0.5">Flee Fight</span>
          </button>
        </div>

        {/* Quick Heal Buttons */}
        {consumables.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {consumables.map((item) => (
              <button
                key={item.id}
                disabled={busy}
                onClick={() => triggerAction('use_item', item.id)}
                className="inline-flex items-center gap-1.5 border border-[#b8935e] bg-[#211a11] hover:bg-[#302518] px-3.5 py-1.5 font-display text-xs text-[#f3dfa8] transition"
              >
                <FlaskConical className="w-3.5 h-3.5 text-[#eed6a1]" />
                Heal: {item.name} (+{item.heal_amount} HP)
              </button>
            ))}
          </div>
        )}

        {/* Single Crisp Latest Event Line (no wall of logs!) */}
        <div className="mt-3 text-center font-lore italic text-sm text-[#c8beac] truncate">
          {latestActionLine}
        </div>
      </motion.div>
    </div>
  );
};
