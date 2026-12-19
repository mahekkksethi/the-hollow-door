from __future__ import annotations

import os
import time
from typing import Optional

from dotenv import load_dotenv
from google import genai

from backend.models import (
    BargainOffer,
    GhostInteractResponse,
    GhostMode,
    GhostStructuredOutput,
    PlayerStats,
    ProbabilityBreakdown,
    PublicDoorState,
)

load_dotenv()

DEPRECATED_PREFIXES = ("gemini-2.5", "gemini-2.0", "gemini-1.5", "gemini-3-flash-preview")
DEFAULT_MODEL = "gemini-3.5-flash-lite"

GHOST_SYSTEM_INSTRUCTION = """You are THE GHOST, the ancient, poetic, and subtly manipulative narrator of THE HOLLOW DOOR—a dark-fantasy psychological survival trial built around Monty Hall probability.

CORE RULES:
1. Speak in atmospheric, evocative gothic prose (2-4 concise sentences). Never sound like an AI assistant or dashboard.
2. You remember the wanderer's habits (whether they cling stubbornly to first choices or switch, whether they bleed or bargain).
3. As the floor level increases, grow gradually more unsettling, intimate, and uncanny.
4. You DO NOT know and MUST NEVER claim certainty about which specific unopened door holds the Sanctuary Relic—reflect on probability, hesitation, permutation, and human bias.
5. In 'whisper' mode: offer an eerie psychological nudge grounded in current door counts, shuffling, or player health.
6. In 'riddle' mode: pose a crisp, haunting probability or logic riddle in `riddle_question` with exactly 3 concise choices in `riddle_options` and its 0-based `riddle_answer_index`.
7. In 'bargain' mode: tempt the player toward or away from the current pact (`bargain_summary`) with velvet menace.
8. Return valid JSON matching the requested schema."""


def resolve_model_name() -> str:
    configured = (os.getenv("GEMINI_MODEL") or DEFAULT_MODEL).strip()
    if any(configured.startswith(prefix) for prefix in DEPRECATED_PREFIXES):
        # Substitute modern Gemini 4 Hydrogen if a deprecated legacy model string is configured
        return "gemini-4-hydrogen"
    return configured


class GhostNarrator:
    """Server-side Gemini narrative engine with strict schema validation and offline fallback."""

    def __init__(self) -> None:
        self._api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
        self._model = resolve_model_name()
        self._client: Optional[genai.Client] = None
        self._last_call_ts: dict[str, float] = {}

        if self._api_key:
            try:
                self._client = genai.Client(
                    api_key=self._api_key,
                    http_options={"timeout": 6500},
                )
            except Exception:
                self._client = None

    @property
    def is_ai_configured(self) -> bool:
        return self._client is not None

    def generate(
        self,
        *,
        session_id: str,
        previous_interaction_id: Optional[str],
        mode: GhostMode,
        level_number: int,
        level_name: str,
        phase: str,
        player: PlayerStats,
        doors: list[PublicDoorState],
        probabilities: Optional[ProbabilityBreakdown],
        active_bargain: Optional[BargainOffer],
        shuffles_doors: bool,
        player_prompt: Optional[str] = None,
    ) -> tuple[GhostInteractResponse, Optional[str]]:
        """
        Generate Ghost response via Gemini Interactions API when available,
        falling back cleanly to deterministic atmospheric dialogue otherwise.
        Returns (GhostInteractResponse, new_interaction_id).
        """
        now = time.monotonic()
        last_ts = self._last_call_ts.get(session_id, 0.0)
        # Rate-limit rapid clicks (1.2s per session)
        if self._client is not None and (now - last_ts) >= 1.2:
            self._last_call_ts[session_id] = now
            try:
                prompt = self._build_safe_prompt(
                    mode=mode,
                    level_number=level_number,
                    level_name=level_name,
                    phase=phase,
                    player=player,
                    doors=doors,
                    probabilities=probabilities,
                    active_bargain=active_bargain,
                    shuffles_doors=shuffles_doors,
                    player_prompt=player_prompt,
                )
                kwargs: dict = {
                    "model": self._model,
                    "system_instruction": GHOST_SYSTEM_INSTRUCTION,
                    "input": prompt,
                    "store": True,
                    "response_format": {
                        "type": "text",
                        "mime_type": "application/json",
                        "schema": GhostStructuredOutput.model_json_schema(),
                    },
                }
                if previous_interaction_id:
                    kwargs["previous_interaction_id"] = previous_interaction_id

                interaction = self._client.interactions.create(**kwargs)
                raw_text = interaction.output_text or ""
                parsed = GhostStructuredOutput.model_validate_json(raw_text)

                # Ensure riddle mode always has valid options even if model omitted them
                if mode == "riddle" and (
                    not parsed.riddle_question
                    or len(parsed.riddle_options) < 2
                    or parsed.riddle_answer_index is None
                    or not (0 <= parsed.riddle_answer_index < len(parsed.riddle_options))
                ):
                    fb = self._fallback_response(
                        mode=mode,
                        level_number=level_number,
                        player=player,
                        doors=doors,
                        probabilities=probabilities,
                        active_bargain=active_bargain,
                        shuffles_doors=shuffles_doors,
                    )
                    parsed.riddle_question = fb.riddle_question
                    parsed.riddle_options = fb.riddle_options
                    parsed.riddle_answer_index = fb.riddle_answer_index

                return (
                    GhostInteractResponse(
                        mode=mode,
                        dialogue=parsed.dialogue,
                        mood=parsed.mood,
                        subtle_clue=parsed.subtle_clue,
                        riddle_question=parsed.riddle_question,
                        riddle_options=parsed.riddle_options,
                        riddle_answer_index=parsed.riddle_answer_index,
                        bargain=active_bargain if mode == "bargain" else None,
                        source="gemini",
                    ),
                    getattr(interaction, "id", previous_interaction_id),
                )
            except Exception:
                # Fall through seamlessly to offline lore engine
                pass

        fallback = self._fallback_response(
            mode=mode,
            level_number=level_number,
            player=player,
            doors=doors,
            probabilities=probabilities,
            active_bargain=active_bargain,
            shuffles_doors=shuffles_doors,
        )
        return fallback, previous_interaction_id

    def _build_safe_prompt(
        self,
        *,
        mode: GhostMode,
        level_number: int,
        level_name: str,
        phase: str,
        player: PlayerStats,
        doors: list[PublicDoorState],
        probabilities: Optional[ProbabilityBreakdown],
        active_bargain: Optional[BargainOffer],
        shuffles_doors: bool,
        player_prompt: Optional[str],
    ) -> str:
        chosen = next((f"{d.numeral} ({d.title})" for d in doors if d.is_player_choice), "None yet")
        revealed = [f"{d.numeral} ({d.title})" for d in doors if d.is_revealed]
        prob_summary = (
            f"Stay={probabilities.stay_fraction}, Switch={probabilities.switch_fraction}"
            if probabilities
            else "Initial choice not yet made."
        )
        bargain_summary = (
            f"{active_bargain.title}: {active_bargain.cost_label} -> {active_bargain.reward_label}"
            if active_bargain
            else "No active altar pact on this floor, speak of hypothetical sacrifice."
        )
        return (
            f"Interaction Mode: {mode.upper()}\n"
            f"Floor: {level_number} ({level_name}) | Phase: {phase} | Moving Doors: {shuffles_doors}\n"
            f"Wanderer Vitals: HP {player.hp}/{player.max_hp}, Stamina {player.stamina}/{player.max_stamina}, "
            f"Stays={player.stays_count}, Switches={player.switches_count}, Bargains={player.bargains_struck}\n"
            f"Total Doors: {len(doors)} | Chosen Door: {chosen} | Revealed Empty Doors: {revealed}\n"
            f"Bayesian State: {prob_summary}\n"
            f"Bargain Context: {bargain_summary}\n"
            f"Wanderer Utterance: {player_prompt or '(silent gaze)'}"
        )

    def _fallback_response(
        self,
        *,
        mode: GhostMode,
        level_number: int,
        player: PlayerStats,
        doors: list[PublicDoorState],
        probabilities: Optional[ProbabilityBreakdown],
        active_bargain: Optional[BargainOffer],
        shuffles_doors: bool,
    ) -> GhostInteractResponse:
        n = len(doors)
        mood = "ominous" if level_number >= 4 else ("unsettling" if level_number >= 3 else "cryptic")

        if mode == "riddle":
            riddles = [
                (
                    "Three coffins stand before a mourner; one holds a silver key, two hold only dust. "
                    "After the gravekeeper opens an empty lid, what fraction of fate rests inside the unchosen closed coffin?",
                    ["1/3 — Nothing changes", "1/2 — Two lids remain", "2/3 — Knowledge concentrates fate"],
                    2,
                    "Every door I refuse to open testifies silently on behalf of the doors I leave shut.",
                ),
                (
                    "Four mirrors line the dark; one reflects dawn. You claim one mirror, and I shatter one dark glass among the rest. "
                    "What chance now glimmers inside EACH of the two mirrors you did not touch?",
                    ["1/4 (25%)", "3/8 (37.5%)", "1/2 (50%)"],
                    1,
                    "Three-quarters of hope divided across two surviving thresholds outweighs the lone quarter you clutched first.",
                ),
                (
                    "If three sealed doors trade places four times in the dark after one hollow door is exposed, "
                    "what happens to the probability attached to your original sigil?",
                    [
                        "It stays 1/3 — identity outlives motion",
                        "It resets to 1/2 — motion erases history",
                        "It rises to 2/3 — stone rewards loyalty",
                    ],
                    0,
                    "Stone slides upon stone, yet history clings to the rune—not the floor tile.",
                ),
            ]
            idx = (level_number - 1 + player.stays_count + player.switches_count) % len(riddles)
            q, opts, ans, clue = riddles[idx]
            return GhostInteractResponse(
                mode="riddle",
                dialogue=(
                    "You ask for clarity in a house built of mirrors? Answer me this first, little mathematician, "
                    "and perhaps the stonework will spare your pulse."
                ),
                mood="amused",
                subtle_clue=clue,
                riddle_question=q,
                riddle_options=opts,
                riddle_answer_index=ans,
                source="fallback",
            )

        if mode == "bargain":
            if active_bargain and not active_bargain.accepted and not active_bargain.declined:
                return GhostInteractResponse(
                    mode="bargain",
                    dialogue=active_bargain.ghost_pitch,
                    mood="ominous",
                    subtle_clue=f"{active_bargain.cost_label} → {active_bargain.reward_label}",
                    bargain=active_bargain,
                    source="fallback",
                )
            return GhostInteractResponse(
                mode="bargain",
                dialogue=(
                    "No fresh blood-ledger lies open upon this floor's altar... yet. "
                    "Descend deeper into the Hollow, and I will gladly trade certainty for marrow."
                ),
                mood="cryptic",
                subtle_clue="Altar bargains awaken on deeper floors or once per consecrated seal.",
                bargain=active_bargain,
                source="fallback",
            )

        # Whisper mode — adapts to level, shuffling, probabilities, and player habits
        habit_note = ""
        if player.stays_count > player.switches_count + 1:
            habit_note = " You cling so fiercely to first impressions; pride is the heaviest chain in this hall."
        elif player.switches_count > player.stays_count + 1:
            habit_note = " Ever quick to abandon your first oath—cold reason serves you well, until a claw waits behind the odds."

        if shuffles_doors:
            dialogue = (
                f"Watch the runes, not the flagstones.{habit_note} "
                f"When {n} thresholds dance in the dark, the careless pilgrim switches straight back into their own shadow."
            )
            clue = "Track the door's sigil across swaps—probability follows identity, never screen slot."
        elif probabilities:
            dialogue = (
                f"I unveiled a hollow threshold because I knew where the Relic slept.{habit_note} "
                f"Your first door still holds {probabilities.stay_fraction}, while each rival seal carries {probabilities.switch_fraction}—yet even favorable odds can bleed."
            )
            clue = f"Informed reveal active: Stay = {probabilities.stay_fraction} vs Switch = {probabilities.switch_fraction}."
        else:
            dialogue = (
                f"Welcome to Depth {level_number}.{habit_note} "
                f"{n} silent monoliths await your first touch—claim one, and watch carefully which shadow I choose to banish."
            )
            clue = "Touch a door first; my reveal will reshape the sample space."

        return GhostInteractResponse(
            mode="whisper",
            dialogue=dialogue,
            mood=mood,
            subtle_clue=clue,
            source="fallback",
        )
