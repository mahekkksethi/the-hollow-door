import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, HelpCircle, Handshake, Send, Sparkles, X, Check, AlertTriangle } from 'lucide-react';
import { GhostInteractResponse, GhostMode, PublicGameSession } from '../types';
import { gameApi } from '../api';
import { sfx } from '../audio';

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
    if (idx === response.riddle_answer_index) {
      sfx.playRelicWin();
      try {
        const updated = await gameApi.claimRiddleReward(session.session_id);
        onSessionUpdate(updated);
      } catch {
        // ignore
      }
    } else {
      sfx.playHit(false);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-xl rounded-2xl border border-purple-800/60 bg-[#0d0b18] p-6 shadow-[0_0_90px_rgba(147,51,234,0.28)]"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <h3 className="font-display text-lg text-purple-100">
              Communion with The Ghost
            </h3>
            <span className="rounded-full border border-purple-800/50 bg-purple-950/60 px-2 py-0.5 text-[10px] uppercase tracking-wider text-purple-300">
              {response?.source === 'gemini'
                ? 'Gemini Live Narrative'
                : session.ai_online
                ? 'Gemini Ready'
                : 'Hollow Lore Engine'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            onClick={() => handleModeSwitch('whisper')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold uppercase tracking-wider border transition ${
              mode === 'whisper'
                ? 'border-purple-500 bg-purple-900/50 text-purple-100'
                : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Whisper
          </button>
          <button
            onClick={() => handleModeSwitch('riddle')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold uppercase tracking-wider border transition ${
              mode === 'riddle'
                ? 'border-indigo-500 bg-indigo-900/50 text-indigo-100'
                : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" /> Riddle
          </button>
          <button
            onClick={() => handleModeSwitch('bargain')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold uppercase tracking-wider border transition ${
              mode === 'bargain'
                ? 'border-amber-500 bg-amber-900/50 text-amber-100'
                : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" /> Bargain
          </button>
        </div>

        {/* Ghost Dialogue Body */}
        <div className="mt-5 min-h-[130px] rounded-xl border border-purple-900/40 bg-gradient-to-b from-purple-950/30 to-black/60 p-4">
          {loading ? (
            <div className="flex items-center justify-center h-28 text-sm italic text-purple-300 animate-pulse">
              The Ghost gathers silver ash to speak...
            </div>
          ) : response ? (
            <div className="space-y-3">
              <p className="font-lore text-xl italic text-slate-100 leading-relaxed">
                “{response.dialogue}”
              </p>
              <div className="text-xs text-purple-300/85 border-t border-purple-900/40 pt-2">
                Omens: {response.subtle_clue}
              </div>

              {/* Riddle Interactive Block */}
              {mode === 'riddle' && response.riddle_question && (
                <div className="mt-3 rounded-lg border border-indigo-800/50 bg-indigo-950/30 p-3.5 space-y-2.5">
                  <p className="text-xs font-medium text-indigo-100 leading-relaxed">
                    {response.riddle_question}
                  </p>
                  <div className="space-y-1.5">
                    {response.riddle_options.map((opt, idx) => {
                      const isPicked = selectedRiddleIdx === idx;
                      const isCorrect = idx === response.riddle_answer_index;
                      let style =
                        'border-slate-700 bg-slate-900/70 text-slate-200 hover:border-indigo-500';
                      if (selectedRiddleIdx !== null) {
                        if (isCorrect)
                          style =
                            'border-emerald-500 bg-emerald-950/60 text-emerald-200';
                        else if (isPicked)
                          style = 'border-red-500 bg-red-950/60 text-red-200';
                      }
                      return (
                        <button
                          key={idx}
                          disabled={selectedRiddleIdx !== null}
                          onClick={() => handleAnswerRiddle(idx)}
                          className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selectedRiddleIdx !== null && (
                    <div className="text-xs font-medium pt-1">
                      {selectedRiddleIdx === response.riddle_answer_index ? (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Answered true! Wisdom restores your breath (+Stamina & Score).
                        </span>
                      ) : (
                        <span className="text-rose-400">
                          The Ghost laughs softly—study the sample space more closely.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Bargain Interactive Block */}
              {mode === 'bargain' && activeBargain && (
                <div className="mt-3 rounded-lg border border-amber-700/60 bg-amber-950/25 p-3.5 space-y-2">
                  <div className="font-display text-sm text-amber-200">
                    {activeBargain.title}
                  </div>
                  <div className="text-xs text-rose-300">
                    Price: <strong>{activeBargain.cost_label}</strong>
                  </div>
                  <div className="text-xs text-emerald-300">
                    Boon: <strong>{activeBargain.reward_label}</strong>
                  </div>

                  {bargainError && (
                    <div className="text-xs text-red-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> {bargainError}
                    </div>
                  )}

                  {activeBargain.accepted ? (
                    <div className="text-xs text-emerald-400 font-semibold pt-1">
                      Pact Sealed on this Floor.
                    </div>
                  ) : activeBargain.declined ? (
                    <div className="text-xs text-slate-400 pt-1">
                      You spurned this altar's offer.
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => handleBargain(true)}
                        className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 transition"
                      >
                        Seal Blood Pact
                      </button>
                      <button
                        onClick={() => handleBargain(false)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 transition"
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

        {/* Optional Freeform Utterance to Ghost */}
        {mode === 'whisper' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customPrompt.trim()) return;
              fetchGhost('whisper', customPrompt.trim());
              setCustomPrompt('');
            }}
            className="mt-4 flex items-center gap-2"
          >
            <input
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Speak to the Ghost (e.g. 'Should I trust my first door?')..."
              className="flex-1 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-purple-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg bg-purple-700 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-600 transition"
            >
              <Send className="w-3.5 h-3.5" /> Ask
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};
