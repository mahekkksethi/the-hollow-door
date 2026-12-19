import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sword, Shield, Footprints, FlaskConical, Skull } from 'lucide-react';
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
  const monster = session.active_monster;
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

  const triggerAction = (action: CombatActionType, itemId?: string) => {
    if (action === 'attack') {
      sfx.playHit(true);
      setShake(true);
      setSlashFlash(true);
      setTimeout(() => setShake(false), 280);
      setTimeout(() => setSlashFlash(false), 180);
    } else {
      sfx.playHit(false);
    }
    onAction(action, itemId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/86 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="sanctum-slab ornate-corners stone-grain relative w-full max-w-2xl p-6 sm:p-7 border-[#7f1d22]/80"
      >
        {/* Boss-Style Header & Bespoke Silhouette */}
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 border border-[#7f1d22] bg-[#210b0d] px-3 py-0.5 font-display text-[10px] uppercase tracking-[0.26em] text-[#e06c75]">
            <Skull className="w-3.5 h-3.5" /> Threshold Ambush
          </span>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl tracking-wide text-[#f3dfa8]">
            {monster.name}
          </h2>
          <p className="font-lore italic text-base text-[#a89f8d]">{monster.title}</p>

          <motion.div
            animate={shake ? { x: [-10, 10, -7, 7, 0] } : { y: [0, -5, 0] }}
            transition={
              shake
                ? { duration: 0.26 }
                : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
            }
            className="relative my-3 flex items-center justify-center"
          >
            <MonsterIllustration silhouette={monster.silhouette} />
            {slashFlash && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-36 h-0.5 bg-[#f3dfa8] -rotate-45 shadow-[0_0_20px_#f3dfa8]" />
              </div>
            )}
          </motion.div>

          {/* Boss Vitality Bar (Dark Souls inspired wide tapered gauge) */}
          <div className="w-full max-w-lg">
            <div className="flex justify-between font-mono text-[11px] text-[#c8beac] mb-1">
              <span className="font-display tracking-wider uppercase text-[#e06c75]">
                {monster.name}
              </span>
              <span>
                {monster.hp}/{monster.max_hp} · ATK {monster.attack} · DEF {monster.defence}
              </span>
            </div>
            <div className="h-2.5 w-full bg-[#090808] border border-[#5e482d]/70 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#6e171c] via-[#a6262c] to-[#c4343b] transition-all duration-300"
                style={{ width: `${monsterHpPct}%` }}
              />
            </div>
            <p
              className={`mt-2 font-lore text-base ${
                monster.intent.includes('LETHAL CLEAVE')
                  ? 'font-semibold text-[#f28b92] animate-pulse'
                  : 'italic text-[#d4af6a]'
              }`}
            >
              {monster.intent}
            </p>
          </div>
        </div>

        {/* Pilgrim Vitals */}
        <div className="mt-4 grid grid-cols-2 gap-4 sanctum-inset p-3.5">
          <div>
            <div className="flex justify-between font-mono text-[11px] text-[#c8beac] mb-1">
              <span>VITALITY</span>
              <span>
                {session.player.hp}/{session.player.max_hp}
              </span>
            </div>
            <div className="h-2 bg-[#080707] border border-[#3d3226] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#7f1d22] to-[#b83239] transition-all"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-mono text-[11px] text-[#c8beac] mb-1">
              <span>ENDURANCE</span>
              <span>
                {session.player.stamina}/{session.player.max_stamina}
              </span>
            </div>
            <div className="h-2 bg-[#080707] border border-[#3d3226] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#8c6d46] to-[#d4af6a] transition-all"
                style={{ width: `${playerStamPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Carved Combat Seals */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            disabled={busy}
            onClick={() => triggerAction('attack')}
            className="flex flex-col items-center border border-[#992228] bg-[#210c0e] hover:bg-[#331215] p-3 text-[#f3dfa8] transition"
          >
            <Sword className="w-4 h-4 mb-1 text-[#e06c75]" />
            <span className="font-display text-xs font-bold uppercase tracking-[0.18em]">
              Strike
            </span>
            <span className="font-mono text-[10px] text-[#a89f8d] mt-0.5">-6 End · Cleave</span>
          </button>

          <button
            disabled={busy}
            onClick={() => triggerAction('defend')}
            className={`flex flex-col items-center border p-3 transition ${
              monster.intent.includes('LETHAL CLEAVE')
                ? 'border-[#eed6a1] bg-[#2c2214] text-[#f3dfa8] shadow-[0_0_22px_rgba(212,175,106,0.3)]'
                : 'border-[#8c6d46] bg-[#181410] hover:bg-[#262019] text-[#e4dccb]'
            }`}
          >
            <Shield className="w-4 h-4 mb-1 text-[#d4af6a]" />
            <span className="font-display text-xs font-bold uppercase tracking-[0.18em]">
              {monster.intent.includes('LETHAL CLEAVE') ? 'Parry & Riposte!' : 'Iron Ward'}
            </span>
            <span className="font-mono text-[10px] text-[#a89f8d] mt-0.5">
              {monster.intent.includes('LETHAL CLEAVE')
                ? 'Deflect Cleave · Counter DMG'
                : 'Halve Blow · +18 End'}
            </span>
          </button>

          <button
            disabled={busy}
            onClick={() => triggerAction('run')}
            className="flex flex-col items-center border border-[#6e563a] bg-[#14110e] hover:bg-[#211b15] p-3 text-[#d4af6a] transition"
          >
            <Footprints className="w-4 h-4 mb-1 text-[#b8935e]" />
            <span className="font-display text-xs font-bold uppercase tracking-[0.18em]">
              Flee ({Math.round(monster.escape_probability * 100)}%)
            </span>
            <span className="font-mono text-[10px] text-[#a89f8d] mt-0.5">-10 End · Slip Dark</span>
          </button>
        </div>

        {/* Satchel Poultices */}
        {consumables.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="font-display text-[10px] uppercase tracking-widest text-[#a89f8d] flex items-center gap-1">
              <FlaskConical className="w-3.5 h-3.5 text-[#d4af6a]" /> Satchel:
            </span>
            {consumables.map((item) => (
              <button
                key={item.id}
                disabled={busy}
                onClick={() => triggerAction('use_item', item.id)}
                className="border border-[#785c3a] bg-[#191510] hover:border-[#d4af6a] px-3 py-1 font-lore text-sm text-[#eed6a1] transition"
              >
                {item.name} (+{item.heal_amount} HP)
              </button>
            ))}
          </div>
        )}

        {/* Chronicle of Blows */}
        <div className="mt-4 max-h-28 overflow-y-auto sanctum-inset p-3 space-y-1 font-lore text-sm text-[#c8beac]">
          {session.combat_log.map((entry, idx) => (
            <div key={idx} className="leading-snug">
              — {entry}
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
