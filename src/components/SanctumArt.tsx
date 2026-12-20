import React from 'react';
import { motion } from 'framer-motion';
import { DoorOutcomeType } from '../types';

interface AncientDoorIllustrationProps {
  doorId: string;
  title: string;
  sigil: string;
  isChoice: boolean;
  isRevealed: boolean;
  isOpened: boolean;
  veiled: boolean;
  outcome: DoorOutcomeType | null;
}

/**
 * Hand-crafted dark-fantasy architectural stone & timber door illustration.
 * Gives every door a distinct physical design and animates swinging leaves on reveal/open.
 */
export const AncientDoorIllustration: React.FC<AncientDoorIllustrationProps> = ({
  doorId,
  title,
  sigil,
  isChoice,
  isRevealed,
  isOpened,
  veiled,
  outcome,
}) => {
  const lower = title.toLowerCase();
  const variant = lower.includes('ash')
    ? 'ash'
    : lower.includes('mirror')
    ? 'mirror'
    : lower.includes('bone')
    ? 'bone'
    : lower.includes('thorn')
    ? 'thorn'
    : lower.includes('eclipse')
    ? 'eclipse'
    : 'ancient';

  const leavesParted = isRevealed || isOpened;

  const trimColor = isOpened
    ? outcome === 'prize'
      ? '#d4af6a'
      : outcome === 'monster' || outcome === 'trap'
      ? '#b83239'
      : '#6e6659'
    : isChoice && !veiled
    ? '#d4af6a'
    : '#785c3a';

  return (
    <div className="relative w-36 h-48 sm:w-40 sm:h-52 flex items-center justify-center select-none">
      <svg viewBox="0 0 160 210" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id={`stoneArch-${doorId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c2723" />
            <stop offset="55%" stopColor="#191614" />
            <stop offset="100%" stopColor="#0d0c0b" />
          </linearGradient>
          <linearGradient id={`leafWood-${doorId}`} x1="0" y1="0" x2="1" y2="1">
            <stop
              offset="0%"
              stopColor={
                variant === 'mirror'
                  ? '#1a1d20'
                  : variant === 'bone'
                  ? '#2a2520'
                  : '#1d1612'
              }
            />
            <stop offset="100%" stopColor="#0c0a09" />
          </linearGradient>
          <radialGradient id={`prizeGlow-${doorId}`} cx="50%" cy="52%" r="50%">
            <stop offset="0%" stopColor="#f3dfa8" stopOpacity="0.6" />
            <stop offset="60%" stopColor="#b8935e" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#050506" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`dangerGlow-${doorId}`} cx="50%" cy="52%" r="50%">
            <stop offset="0%" stopColor="#c4343b" stopOpacity="0.55" />
            <stop offset="70%" stopColor="#450d10" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#050506" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Floor Threshold Step */}
        <path
          d="M10 196 L150 196 L156 206 L4 206 Z"
          fill="#1f1b18"
          stroke="#4a4138"
          strokeWidth="1.2"
        />

        {/* Outer Chiseled Stone Archway */}
        <path
          d="M18 196 L18 86 A62 62 0 0 1 142 86 L142 196 Z"
          fill={`url(#stoneArch-${doorId})`}
          stroke={trimColor}
          strokeWidth="2"
        />

        {/* Stone Voussoir Mortar Lines */}
        <path
          d="M28 196 L28 88 A52 52 0 0 1 132 88 L132 196 Z"
          fill="#060607"
          stroke="#3d342c"
          strokeWidth="1.5"
        />
        {/* Keystone at Crown of Arch */}
        <polygon
          points="72,18 88,18 84,36 76,36"
          fill="#2b2520"
          stroke={trimColor}
          strokeWidth="1.4"
        />

        {/* Deep Interior Abyss (visible when door leaves swing open) */}
        <g>
          {isOpened && outcome === 'prize' && (
            <>
              <ellipse cx="80" cy="118" rx="46" ry="68" fill={`url(#prizeGlow-${doorId})`} />
              {/* Ornate Sanctuary Key */}
              <g transform="translate(80, 114)">
                <circle cx="0" cy="-22" r="12" fill="none" stroke="#eed6a1" strokeWidth="2.4" />
                <circle cx="0" cy="-22" r="5" fill="none" stroke="#d4af6a" strokeWidth="1.4" />
                <line x1="0" y1="-10" x2="0" y2="28" stroke="#eed6a1" strokeWidth="2.6" />
                <line x1="0" y1="16" x2="9" y2="16" stroke="#eed6a1" strokeWidth="2.2" />
                <line x1="0" y1="24" x2="11" y2="24" stroke="#eed6a1" strokeWidth="2.2" />
              </g>
            </>
          )}

          {isOpened && outcome === 'monster' && (
            <>
              <ellipse cx="80" cy="118" rx="46" ry="68" fill={`url(#dangerGlow-${doorId})`} />
              {/* Predatory Glowing Eyes & Claws in the Dark */}
              <path
                d="M58 102 Q67 95 74 103 Q66 106 58 102 Z"
                fill="#ef4444"
              />
              <path
                d="M102 102 Q93 95 86 103 Q94 106 102 102 Z"
                fill="#ef4444"
              />
              <path
                d="M62 135 L68 152 M74 137 L78 156 M88 137 L84 156 M98 135 L92 152"
                stroke="#b8935e"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          )}

          {isOpened && outcome === 'trap' && (
            <>
              <ellipse cx="80" cy="118" rx="44" ry="64" fill={`url(#dangerGlow-${doorId})`} />
              {/* Iron Spike Pendulum / Snare */}
              <path
                d="M44 82 L76 130 M116 82 L84 130 M48 150 L112 110"
                stroke="#9a784c"
                strokeWidth="2.2"
              />
              <circle cx="80" cy="126" r="9" fill="none" stroke="#c4343b" strokeWidth="2" />
            </>
          )}

          {isOpened && outcome === 'cache' && (
            <>
              <ellipse cx="80" cy="120" rx="40" ry="56" fill={`url(#prizeGlow-${doorId})`} />
              {/* Alchemical Reliquary Vessel */}
              <path
                d="M72 96 L88 96 L85 110 L96 132 A16 16 0 0 1 64 132 L75 110 Z"
                fill="#292118"
                stroke="#d4af6a"
                strokeWidth="2"
              />
              <circle cx="80" cy="128" r="5" fill="#d4af6a" opacity="0.8" />
            </>
          )}

          {(isRevealed || (isOpened && outcome === 'empty')) && (
            <g opacity="0.55">
              {/* Cold drifting ash wisps inside empty vault */}
              <path
                d="M52 148 Q80 134 106 146"
                stroke="#6e6659"
                strokeWidth="1.5"
                fill="none"
              />
              <path
                d="M58 122 Q82 112 100 124"
                stroke="#4a4138"
                strokeWidth="1.3"
                fill="none"
              />
              <circle cx="80" cy="106" r="11" fill="none" stroke="#4a4138" strokeWidth="1.2" />
            </g>
          )}
        </g>

        {/* Left Physical Door Leaf (animates inward when parted) */}
        <motion.g
          animate={{
            scaleX: leavesParted ? 0.24 : 1,
            x: leavesParted ? 21 : 0,
            opacity: leavesParted ? 0.72 : 1,
          }}
          style={{ transformOrigin: '28px 118px' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <path
            d="M29 195 L29 88 A51 51 0 0 1 79.5 38 L79.5 195 Z"
            fill={`url(#leafWood-${doorId})`}
            stroke="#4a3d31"
            strokeWidth="1.3"
          />
          {/* Door-specific architectural detailing */}
          {variant === 'ash' && (
            <>
              <line x1="45" y1="52" x2="45" y2="194" stroke="#090807" strokeWidth="1.4" />
              <line x1="63" y1="42" x2="63" y2="194" stroke="#090807" strokeWidth="1.4" />
              <rect x="30" y="92" width="48" height="5" fill="#2c241d" stroke="#6e563a" strokeWidth="0.8" />
              <rect x="30" y="158" width="48" height="5" fill="#2c241d" stroke="#6e563a" strokeWidth="0.8" />
            </>
          )}
          {variant === 'mirror' && (
            <path
              d="M38 184 L38 92 A42 42 0 0 1 73 54 L73 184 Z"
              fill="#14181c"
              stroke="#8c6d46"
              strokeWidth="1.2"
            />
          )}
          {variant === 'bone' && (
            <>
              <path d="M34 86 Q56 76 77 92" stroke="#9e927f" strokeWidth="1.6" fill="none" opacity="0.55" />
              <path d="M34 112 Q56 102 77 118" stroke="#9e927f" strokeWidth="1.6" fill="none" opacity="0.55" />
              <path d="M34 138 Q56 128 77 144" stroke="#9e927f" strokeWidth="1.6" fill="none" opacity="0.55" />
            </>
          )}
          {variant === 'thorn' && (
            <path
              d="M36 185 Q58 140 44 95 Q62 72 75 52"
              stroke="#6e563a"
              strokeWidth="1.5"
              fill="none"
            />
          )}
          {/* Left Brass Ring Knocker */}
          <circle cx="69" cy="126" r="4.5" fill="none" stroke="#b8935e" strokeWidth="1.6" />
        </motion.g>

        {/* Right Physical Door Leaf */}
        <motion.g
          animate={{
            scaleX: leavesParted ? 0.24 : 1,
            x: leavesParted ? -21 : 0,
            opacity: leavesParted ? 0.72 : 1,
          }}
          style={{ transformOrigin: '132px 118px' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <path
            d="M131 195 L131 88 A51 51 0 0 0 80.5 38 L80.5 195 Z"
            fill={`url(#leafWood-${doorId})`}
            stroke="#4a3d31"
            strokeWidth="1.3"
          />
          {variant === 'ash' && (
            <>
              <line x1="97" y1="42" x2="97" y2="194" stroke="#090807" strokeWidth="1.4" />
              <line x1="115" y1="52" x2="115" y2="194" stroke="#090807" strokeWidth="1.4" />
              <rect x="82" y="92" width="48" height="5" fill="#2c241d" stroke="#6e563a" strokeWidth="0.8" />
              <rect x="82" y="158" width="48" height="5" fill="#2c241d" stroke="#6e563a" strokeWidth="0.8" />
            </>
          )}
          {variant === 'mirror' && (
            <path
              d="M122 184 L122 92 A42 42 0 0 0 87 54 L87 184 Z"
              fill="#14181c"
              stroke="#8c6d46"
              strokeWidth="1.2"
            />
          )}
          {variant === 'bone' && (
            <>
              <path d="M126 86 Q104 76 83 92" stroke="#9e927f" strokeWidth="1.6" fill="none" opacity="0.55" />
              <path d="M126 112 Q104 102 83 118" stroke="#9e927f" strokeWidth="1.6" fill="none" opacity="0.55" />
              <path d="M126 138 Q104 128 83 144" stroke="#9e927f" strokeWidth="1.6" fill="none" opacity="0.55" />
            </>
          )}
          {variant === 'thorn' && (
            <path
              d="M124 185 Q102 140 116 95 Q98 72 85 52"
              stroke="#6e563a"
              strokeWidth="1.5"
              fill="none"
            />
          )}
          {/* Right Brass Ring Knocker */}
          <circle cx="91" cy="126" r="4.5" fill="none" stroke="#b8935e" strokeWidth="1.6" />
        </motion.g>

        {/* Central Inscribed Seal Medallion when Closed */}
        {!leavesParted && (
          <g>
            <circle
              cx="80"
              cy="94"
              r="18"
              fill="#110f0d"
              stroke={isChoice && !veiled ? '#eed6a1' : '#8c6d46'}
              strokeWidth="1.6"
            />
            <text
              x="80"
              y="101"
              textAnchor="middle"
              fill={veiled ? '#6e6659' : isChoice ? '#f3dfa8' : '#d4af6a'}
              fontSize="19"
              fontFamily="Cinzel, serif"
            >
              {veiled ? '❖' : sigil}
            </text>
          </g>
        )}

        {/* Flanking Threshold Wax Candles */}
        <g>
          <rect x="12" y="182" width="4" height="14" fill="#cbbba0" />
          <circle cx="14" cy="179" r="2.6" fill="#f59e0b" />
          <circle cx="14" cy="179" r="7" fill="#f59e0b" opacity="0.18" />

          <rect x="144" y="182" width="4" height="14" fill="#cbbba0" />
          <circle cx="146" cy="179" r="2.6" fill="#f59e0b" />
          <circle cx="146" cy="179" r="7" fill="#f59e0b" opacity="0.18" />
        </g>
      </svg>
    </div>
  );
};

export const GhostApparitionPortrait: React.FC<{ mood?: string }> = () => (
  <motion.svg
    animate={{ y: [0, -4, 0] }}
    transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
    viewBox="0 0 120 150"
    className="w-24 h-28 sm:w-28 sm:h-32 shrink-0"
  >
    <defs>
      <radialGradient id="ghostMist" cx="50%" cy="42%" r="52%">
        <stop offset="0%" stopColor="#d4af6a" stopOpacity="0.22" />
        <stop offset="65%" stopColor="#7d7466" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#050506" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="74" rx="52" ry="64" fill="url(#ghostMist)" />
    {/* Tattered spectral cowl & drapery */}
    <path
      d="M60 14 C40 16 30 38 28 66 L18 132 L38 118 L50 138 L62 122 L75 138 L86 118 L102 132 L92 66 C90 38 80 16 60 14 Z"
      fill="#161412"
      stroke="#8c6d46"
      strokeWidth="1.4"
      opacity="0.92"
    />
    {/* Cracked Porcelain / Tarnished Bronze Mask */}
    <ellipse
      cx="60"
      cy="45"
      rx="13"
      ry="17"
      fill="#cfc5b4"
      stroke="#5e482d"
      strokeWidth="1.3"
      opacity="0.9"
    />
    {/* Fracture line */}
    <path d="M63 29 L59 42 L64 51 L60 61" stroke="#2b241d" strokeWidth="1" fill="none" />
    {/* Hollow abyssal eyes with faint pale-gold pinpricks */}
    <ellipse cx="54.5" cy="44" rx="3.2" ry="2.2" fill="#090808" />
    <ellipse cx="65.5" cy="44" rx="3.2" ry="2.2" fill="#090808" />
    <circle cx="54.5" cy="44" r="0.9" fill="#eed6a1" />
    <circle cx="65.5" cy="44" r="0.9" fill="#eed6a1" />
  </motion.svg>
);

export const MonsterIllustration: React.FC<{
  silhouette: 'stalker' | 'sentinel' | 'choir' | 'warden';
}> = ({ silhouette }) => {
  const artMap: Record<'stalker' | 'sentinel' | 'choir' | 'warden', string> = {
    stalker: '/art/hollow_stalker.png',
    sentinel: '/art/weeping_sentinel.png',
    choir: '/art/choir_of_teeth.png',
    warden: '/art/abyssal_warden.png',
  };

  return (
    <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center select-none">
      {/* Subtle pulsing crimson backlight */}
      <div
        className="pointer-events-none absolute inset-2 rounded-full blur-2xl opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(184, 50, 57, 0.55) 0%, rgba(15, 10, 10, 0) 72%)',
        }}
      />
      <img
        src={artMap[silhouette] ?? '/art/hollow_stalker.png'}
        alt={silhouette}
        draggable={false}
        className="relative z-10 w-full h-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.95)]"
        style={{
          WebkitMaskImage:
            'radial-gradient(circle at center, rgba(0,0,0,1) 58%, rgba(0,0,0,0.65) 78%, rgba(0,0,0,0) 98%)',
          maskImage:
            'radial-gradient(circle at center, rgba(0,0,0,1) 58%, rgba(0,0,0,0.65) 78%, rgba(0,0,0,0) 98%)',
        }}
      />
    </div>
  );
};
