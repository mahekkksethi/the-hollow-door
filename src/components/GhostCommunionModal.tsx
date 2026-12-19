import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, HelpCircle, Handshake, Send, X, Check, AlertTriangle } from 'lucide-react';
import { GhostInteractResponse, GhostMode, PublicGameSession } from '../types';
import { gameApi } from '../api';
import { sfx } from '../audio';
import { GhostApparitionPortrait } from './SanctumArt';

interface GhostCommunionModalProps {
  session: PublicGameSession;
  initialMode: GhostMode;
  onClose: () => void;
  onSessionUpdate: (next: PublicGameSession) => void;
}

export const GhostCommunionModal: React.FC<GhostCommunionModalProps> = ({
  session,
  initialMode,
  onClose,
  onSessionUpdate,
}) => {
  const [mode, setMode] = useState<GhostMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<GhostInteractResponse | null>(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [selectedRiddleIdx, setSelectedRiddleIdx] = useState<number | null>(null);
  const [bargainError, setBargainError] = useState<string | null>(null);

  const fetchGhost = async (targetMode: GhostMode, promptText?: string) => {
    setLoading(true);
    setSelectedRiddleIdx(null);
    setBargainError(null);
    try {
      const res = await gameApi.askGhost(session.session_id, targetMode, promptText);
      sfx.playGhostChime();
      setResponse(res);
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGhost(initialMode);
  }, [initialMode]);

  const handleModeSwitch = (m: GhostMode) => {
    setMode(m);
    fetchGhost(m);
  };

  const handleAnswerRiddle = async (idx: number) => {
    if (selectedRiddleIdx !== null || !response) return;
    setSelectedRiddleIdx(idx);
    const isRight = idx === response.riddle_answer_index;
    if (isRight) {
      sfx.playRelicWin();
    } else {
      sfx.playHit(false);
    }
    try {
      const updated = await gameApi.claimRiddleReward(session.session_id, isRight);
      onSessionUpdate(updated);
    } catch {
      // ignore
    }
  };

  const handleBargain = async (accept: boolean) => {
    setBargainError(null);
    try {
      const updated = await gameApi.decideBargain(session.session_id, accept);
      if (accept) sfx.playRelicWin();
      onSessionUpdate(updated);
      onClose();
    } catch (err) {
      setBargainError(err instanceof Error ? err.message : 'Cannot seal pact.');
    }
  };

  const activeBargain = session.active_bargain;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="sanctum-slab ornate-corners stone-grain w-full max-w-2xl p-6 sm:p-7"
      >
        {/* Top Manuscript Header */}
        <div className="flex items-center justify-between border-b bronze-hairline pb-3.5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#9a784c]">
              {response?.source === 'gemini'
                ? 'Apparition of the Threshold · Live Oracle'
                : 'Apparition of the Threshold · Sanctum Chronicle'}
            </div>
            <h3 className="font-display text-xl tracking-wide text-[#f3dfa8] mt-0.5">
              Communion in the Dark
            </h3>
          </div>
          <button
            onClick={onClose}
            className="border border-[#4a4138] bg-[#0e0c0b] p-1.5 text-[#a89f8d] hover:border-[#b8935e] hover:text-[#f3dfa8] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Seals */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 font-display text-xs uppercase tracking-[0.16em]">
          <button
            onClick={() => handleModeSwitch('whisper')}
            className={`flex items-center justify-center gap-1.5 py-2 border transition ${
              mode === 'whisper'
                ? 'border-[#d4af6a] bg-[#241c12] text-[#f3dfa8]'
                : 'border-[#342e28] bg-[#0f0d0c] text-[#8f8677] hover:text-[#e4dccb]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Whisper
          </button>
          <button
            onClick={() => handleModeSwitch('riddle')}
            className={`flex items-center justify-center gap-1.5 py-2 border transition ${
              mode === 'riddle'
                ? 'border-[#d4af6a] bg-[#241c12] text-[#f3dfa8]'
                : 'border-[#342e28] bg-[#0f0d0c] text-[#8f8677] hover:text-[#e4dccb]'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" /> Riddle
          </button>
          <button
            onClick={() => handleModeSwitch('bargain')}
            className={`flex items-center justify-center gap-1.5 py-2 border transition ${
              mode === 'bargain'
                ? 'border-[#b83239] bg-[#260e11] text-[#f3dfa8]'
                : 'border-[#342e28] bg-[#0f0d0c] text-[#8f8677] hover:text-[#e4dccb]'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" /> Bargain
          </button>
        </div>

        {/* Portrait + Illuminated Manuscript Dialogue */}
        <div className="mt-5 sanctum-inset p-5 min-h-[165px] flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <GhostApparitionPortrait mood={response?.mood} />

          <div className="flex-1 w-full">
            {loading ? (
              <div className="flex items-center h-28 font-lore text-lg italic text-[#b8935e] animate-pulse">
                Cold ash coils around the porcelain mask as the Ghost draws breath…
              </div>
            ) : response ? (
              <div className="space-y-3">
                <p className="font-lore text-xl sm:text-2xl italic text-[#f3dfa8] leading-relaxed">
                  “{response.dialogue}”
                </p>
                <div className="text-sm font-lore italic text-[#a89f8d] border-t border-[#342e28] pt-2">
                  Omen: {response.subtle_clue}
                </div>

                {/* Riddle Tablet */}
                {mode === 'riddle' && response.riddle_question && (
                  <div className="mt-3 border border-[#5e482d]/60 bg-[#14110e] p-4 space-y-3">
                    <p className="font-lore text-base text-[#e4dccb] leading-relaxed">
                      {response.riddle_question}
                    </p>
                    <div className="space-y-2">
                      {response.riddle_options.map((opt, idx) => {
                        const isPicked = selectedRiddleIdx === idx;
                        const isCorrect = idx === response.riddle_answer_index;
                        let style =
                          'border-[#3d342b] bg-[#0c0b0a] text-[#e4dccb] hover:border-[#b8935e]';
                        if (selectedRiddleIdx !== null) {
                          if (isCorrect)
                            style = 'border-[#d4af6a] bg-[#241c11] text-[#f3dfa8]';
                          else if (isPicked)
                            style = 'border-[#992228] bg-[#260e10] text-[#e06c75]';
                        }
                        return (
                          <button
                            key={idx}
                            disabled={selectedRiddleIdx !== null}
                            onClick={() => handleAnswerRiddle(idx)}
                            className={`w-full text-left border px-3.5 py-2 font-lore text-base transition ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {selectedRiddleIdx !== null && (
                      <div className="text-sm font-lore pt-2 space-y-1.5 border-t border-[#342e28]">
                        {selectedRiddleIdx === response.riddle_answer_index ? (
                          <span className="text-[#eed6a1] font-semibold flex items-center gap-1.5">
                            <Check className="w-4 h-4 text-[#d4af6a]" /> Answered True! +16
                            Endurance, +65 Score, and a Blood Omen now marks a false door!
                          </span>
                        ) : (
                          <span className="text-[#e06c75] font-semibold block">
                            Blood-Tithe Exacted (-10 Vitality, -8 Endurance)! Study the proof below:
                          </span>
                        )}
                        <p className="text-sm italic text-[#c8beac]">{response.subtle_clue}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Blood Bargain Altar */}
                {mode === 'bargain' && activeBargain && (
                  <div className="mt-3 border border-[#7f1d22]/70 bg-[#180c0d] p-4 space-y-2">
                    <div className="font-display text-sm tracking-wider uppercase text-[#f3dfa8]">
                      {activeBargain.title}
                    </div>
                    <div className="font-mono text-xs text-[#e06c75]">
                      TOLL: <strong>{activeBargain.cost_label}</strong>
                    </div>
                    <div className="font-mono text-xs text-[#d4af6a]">
                      BOON: <strong>{activeBargain.reward_label}</strong>
                    </div>

                    {bargainError && (
                      <div className="text-xs text-[#e06c75] flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> {bargainError}
                      </div>
                    )}

                    {activeBargain.accepted ? (
                      <div className="font-display text-xs uppercase tracking-widest text-[#d4af6a] pt-1">
                        Covenant Sealed Upon This Depth
                      </div>
                    ) : activeBargain.declined ? (
                      <div className="font-lore italic text-sm text-[#7d7466] pt-1">
                        You turned away from this offering.
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 pt-2">
                        <button
                          onClick={() => handleBargain(true)}
                          className="border border-[#c4343b] bg-[#450d10] hover:bg-[#5e1216] px-4 py-1.5 font-display text-xs uppercase tracking-widest text-[#f3dfa8] transition"
                        >
                          Sign in Blood
                        </button>
                        <button
                          onClick={() => handleBargain(false)}
                          className="border border-[#4a4138] bg-[#12100e] hover:border-[#8c6d46] px-4 py-1.5 font-display text-xs uppercase tracking-widest text-[#a89f8d] transition"
                        >
                          Refuse
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Freeform Question to the Ghost */}
        {mode === 'whisper' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customPrompt.trim()) return;
              fetchGhost('whisper', customPrompt.trim());
              setCustomPrompt('');
            }}
            className="mt-4 flex items-center gap-2.5"
          >
            <input
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Utter a question into the dark…"
              className="flex-1 border border-[#4a4138] bg-[#090808] px-3.5 py-2 font-lore text-base text-[#e4dccb] placeholder:text-[#6e6659] focus:border-[#b8935e] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 border border-[#8c6d46] bg-[#211a12] hover:bg-[#302519] px-4 py-2 font-display text-xs uppercase tracking-widest text-[#eed6a1] transition"
            >
              <Send className="w-3.5 h-3.5" /> Speak
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};
