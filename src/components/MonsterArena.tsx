import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sword, Shield, Footprints, FlaskConical, Skull } from 'lucide-react';
import { CombatActionType, PublicGameSession } from '../types';
import { sfx } from '../audio';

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
  const monster = session.active_monster;
  if (!monster) return null;

  const consumables = session.player.inventory.filter((i) => i.kind === 'consumable');
  const monsterHpPct = Math.max(0, Math.min(100, (monster.hp / monster.max_hp) * 100));
  const playerHpPct = Math.max(
    0,
    Math.min(100, (session.player.hp / session.player.max_hp) * 100)
  );
  const playerStamPct = Math.max(
    0,
    Math.min(100, (session.player.stamina / session.player.max_stamina) * 100)
  );

  const triggerAction = (action: CombatActionType, itemId?: string) => {
    if (action === 'attack') {
      sfx.playHit(true);
      setShake(true);
      setTimeout(() => setShake(false), 260);
    } else {
      sfx.playHit(false);
    }
    onAction(action, itemId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl rounded-2xl border border-red-900/60 bg-gradient-to-b from-[#160b12] via-[#0d0b14] to-[#08070d] p-6 shadow-[0_0_90px_rgba(220,38,38,0.25)]"
      >
        {/* Monster Header & Silhouette */}
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-800/60 bg-red-950/60 px-3 py-0.5 text-[11px] uppercase tracking-[0.2em] text-red-300">
            <Skull className="w-3.5 h-3.5" /> Threshold Ambush
          </span>
          <h2 className="mt-2 font-display text-2xl text-red-100">{monster.name}</h2>
          <p className="text-xs uppercase tracking-widest text-slate-400">
            {monster.title}
          </p>

          {/* Original Dark-Fantasy SVG Monster Silhouette */}
          <motion.div
            animate={shake ? { x: [-8, 8, -6, 6, 0] } : { y: [0, -5, 0] }}
            transition={
              shake
                ? { duration: 0.25 }
                : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
            }
            className="my-5 flex h-36 w-36 items-center justify-center rounded-full border border-red-900/50 bg-[radial-gradient(circle,#2d0b18_0%,#090810_75%)] shadow-inner"
          >
            <svg viewBox="0 0 120 120" className="w-28 h-28">
              <defs>
                <radialGradient id="eyeGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fca5a5" />
                  <stop offset="100%" stopColor="#dc2626" />
                </radialGradient>
              </defs>
              {/* Horned / Cloaked Abyssal Silhouette */}
              <path
                d="M60 14 L42 36 L26 20 L34 52 L20 98 L45 88 L60 104 L75 88 L100 98 L86 52 L94 20 L78 36 Z"
                fill="#0b0710"
                stroke="#ef4444"
                strokeWidth="2"
              />
              <circle cx="48" cy="52" r="4.5" fill="url(#eyeGlow)" />
              <circle cx="72" cy="52" r="4.5" fill="url(#eyeGlow)" />
              {monster.silhouette === 'choir' && (
                <circle cx="60" cy="40" r="3.5" fill="url(#eyeGlow)" />
              )}
              <path
                d="M46 68 Q60 78 74 68"
                stroke="#f87171"
                strokeWidth="2"
                fill="none"
              />
            </svg>
          </motion.div>

          {/* Monster HP Bar */}
          <div className="w-full max-w-md">
            <div className="flex justify-between text-xs font-mono text-red-200 mb-1">
              <span>{monster.name} Vitality</span>
              <span>
                {monster.hp} / {monster.max_hp} HP · ATK {monster.attack} · DEF{' '}
                {monster.defence}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-red-950">
              <div
                className="h-full bg-gradient-to-r from-red-700 to-rose-500 transition-all duration-300"
                style={{ width: `${monsterHpPct}%` }}
              />
            </div>
            <p className="mt-2 text-xs italic text-amber-300/90">{monster.intent}</p>
          </div>
        </div>

        {/* Player Quick Vitals */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <div>
            <div className="flex justify-between text-[11px] font-mono text-slate-300 mb-1">
              <span>YOUR HEALTH</span>
              <span>
                {session.player.hp}/{session.player.max_hp}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px] font-mono text-slate-300 mb-1">
              <span>YOUR STAMINA</span>
              <span>
                {session.player.stamina}/{session.player.max_stamina}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all"
                style={{ width: `${playerStamPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Combat Actions */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            disabled={busy}
            onClick={() => triggerAction('attack')}
            className="flex flex-col items-center rounded-xl border border-red-700/70 bg-red-950/50 p-3 text-red-100 hover:bg-red-900/60 transition"
          >
            <Sword className="w-5 h-5 mb-1 text-red-400" />
            <span className="text-xs font-bold uppercase tracking-wider">Attack</span>
            <span className="text-[10px] text-slate-400 mt-0.5">-6 Stamina · Strike</span>
          </button>

          <button
            disabled={busy}
            onClick={() => triggerAction('defend')}
            className="flex flex-col items-center rounded-xl border border-indigo-700/70 bg-indigo-950/50 p-3 text-indigo-100 hover:bg-indigo-900/60 transition"
          >
            <Shield className="w-5 h-5 mb-1 text-indigo-400" />
            <span className="text-xs font-bold uppercase tracking-wider">Defend</span>
            <span className="text-[10px] text-slate-400 mt-0.5">
              Halve Dmg · +16 Stamina
            </span>
          </button>

          <button
            disabled={busy}
            onClick={() => triggerAction('run')}
            className="flex flex-col items-center rounded-xl border border-amber-700/70 bg-amber-950/50 p-3 text-amber-100 hover:bg-amber-900/60 transition"
          >
            <Footprints className="w-5 h-5 mb-1 text-amber-400" />
            <span className="text-xs font-bold uppercase tracking-wider">
              Run ({Math.round(monster.escape_probability * 100)}%)
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">-10 Stamina · Escape</span>
          </button>
        </div>

        {/* Consumables in Combat */}
        {consumables.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <FlaskConical className="w-3.5 h-3.5 text-purple-400" /> Poultices:
            </span>
            {consumables.map((item) => (
              <button
                key={item.id}
                disabled={busy}
                onClick={() => triggerAction('use_item', item.id)}
                className="rounded-lg border border-purple-800/60 bg-purple-950/50 px-2.5 py-1 text-xs text-purple-200 hover:bg-purple-900/60 transition"
              >
                Use {item.name} (+{item.heal_amount} HP)
              </button>
            ))}
          </div>
        )}

        {/* Combat Log */}
        <div className="mt-4 max-h-28 overflow-y-auto rounded-lg border border-slate-800/90 bg-black/50 p-3 space-y-1 font-mono text-xs text-slate-300">
          {session.combat_log.map((entry, idx) => (
            <div key={idx} className="leading-relaxed">
              › {entry}
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
