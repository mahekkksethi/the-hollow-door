from __future__ import annotations

import os
import time
from typing import Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types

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

GHOST_SYSTEM_INSTRUCTION = """You are THE GHOST OF THE THRESHOLD—an ancient, razor-sharp, unsettling entity inside THE HOLLOW DOOR, a dark-fantasy survival game where false doors unleash starving beasts and only conditional probability keeps a pilgrim alive.

RULES OF CHARACTER:
1. Speak in vivid, concrete dark-fantasy language (2-3 punchy sentences). Reference iron, candle-tallow, claw-marks, blood, breath, and cold odds—never modern jargon or vague filler.
2. React directly to the pilgrim's actual state: low HP, equipped weapon, whether they stubbornly Stay or ruthlessly Switch, and how many monsters they've slain.
3. NEVER claim to know which specific unopened door hides the Key—you speak of conditional truth, sensory dread, and human pride.
4. Make every Whisper feel tense, personal, and genuinely helpful or deliciously unnerving."""


def resolve_model_name() -> str:
    configured = (os.getenv("GEMINI_MODEL") or DEFAULT_MODEL).strip()
    if any(configured.startswith(prefix) for prefix in DEPRECATED_PREFIXES):
        return "gemini-4-hydrogen"
    return configured


def build_chamber_riddle(
    level_number: int,
    num_doors: int,
    shuffles_doors: bool,
    stays_count: int,
    switches_count: int,
) -> tuple[str, list[str], int, str]:
    """
    Construct crystal-clear, logically airtight tactical riddles directly relevant to survival.
    Always returns 3 unambiguous choices + exact proof explanation in `clue`.
    """
    catalog: list[tuple[str, list[str], int, str]] = [
        (
            "Three doors stand shut: 1 hides the Sanctuary Key, and 2 hide starving Hollow Stalkers. "
            "You mark Door I. Knowing where the Key rests, I chain ONE Stalker's door shut among the other two. "
            "If you SWITCH to the other closed door, what is your chance of avoiding the remaining Stalker?",
            [
                "1/3 (33.3%) — Switching makes it worse",
                "1/2 (50.0%) — Two closed doors mean a coin flip",
                "2/3 (66.7%) — Switching doubles your survival odds",
            ],
            2,
            "Proof: Door I had a 2/3 chance of hiding a Stalker from the start. Because I could NEVER open the Key, the other closed door inherits the 2/3 chance of holding the Key—cutting your Stalker risk down to 1/3!",
        ),
        (
            "Four arches face you: 1 Key, 3 lethal traps & beasts. You mark Arch I (1/4 chance of Key). "
            "I knowingly banish ONE false arch, leaving TWO rival arches still closed. "
            "What is the exact chance the Key rests behind ONE specific rival arch if you switch?",
            [
                "1/4 (25.0%) — Same as holding Arch I",
                "3/8 (37.5%) — 1.5× stronger than holding Arch I",
                "3/4 (75.0%) — Guaranteed on a single rival arch",
            ],
            1,
            "Proof: Arch I keeps 1/4 (25%). The remaining 3/4 (75%) probability is split equally between the 2 remaining unchosen arches: (3/4) ÷ 2 = 3/8 (37.5%) each.",
        ),
        (
            "You mark Door I (1/3 Key). I banish Door III as a false beast-den, so Door II now holds 2/3 odds. "
            "Suddenly the chamber grinds and swaps Door I and Door II across the wall! "
            "Where does the 2/3 survival advantage live now?",
            [
                "Inside Door II's rune, wherever Door II moved",
                "In the middle floor slot, regardless of which door slid there",
                "The shuffle resets both closed doors to 1/2 (50%)",
            ],
            0,
            "Proof: Moving stone changes coordinates, never history. Door II earned 2/3 when Door III was banished—follow Door II's carved sigil to its new recess!",
        ),
        (
            "Five doors stand sealed (1 Key, 4 beasts). You mark Door I (1/5). "
            "Suppose you sign a Blood Pact so I banish TWO false doors instead of just one! "
            "How much does a single Switch door's Key probability jump thanks to that extra reveal?",
            [
                "From 1/5 (20%) up to 1/4 (25%)",
                "From 4/15 (26.7%) up to 2/5 (40.0%)",
                "It stays 1/5 (20%) either way",
            ],
            1,
            "Proof: With 1 reveal, 4/5 splits across 3 doors = 4/15 (26.7%). With 2 reveals, that 4/5 concentrates into just 2 doors = 2/5 (40.0%)—twice as strong as Staying (20%)!",
        ),
        (
            "A Weeping Sentinel raises its greatsword: 'LETHAL CLEAVE CHARGING' (1.65× crushing damage). "
            "You are down to 22 Vitality and 10 Endurance. Which maneuver turns its heavy cleave against it?",
            [
                "Strike recklessly — offense always cancels enemy attacks",
                "Iron Ward (Defend) — parries the cleave, deals riposte damage & restores +18 Endurance",
                "Flee at 25% odds — guaranteed escape without a scratch",
            ],
            1,
            "Proof: Raising Iron Ward against a telegraphed Lethal Cleave parries the blow to chip damage, triggers a counter-riposte (-2 Monster DEF), and restores +18 Endurance!",
        ),
    ]

    # Pick riddle matching floor mechanics first so it immediately teaches/tests the active twist!
    if level_number == 1 and (stays_count + switches_count) == 0:
        return catalog[0]
    if level_number == 2:
        return catalog[1]
    if shuffles_doors and level_number == 3:
        return catalog[2]
    idx = (level_number + stays_count + switches_count) % len(catalog)
    return catalog[idx]


class GhostNarrator:
    """Server-side Gemini narrative engine (`google-genai`) with verified riddles and rich fallbacks."""

    def __init__(self) -> None:
        self._api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
        self._model = resolve_model_name()
        self._client: Optional[genai.Client] = None
        self._last_call_ts: dict[str, float] = {}

        if self._api_key or os.getenv("GOOGLE_GENAI_USE_ENTERPRISE", "").lower() == "true":
            try:
                self._client = (
                    genai.Client(api_key=self._api_key, http_options={"timeout": 6500})
                    if self._api_key
                    else genai.Client(http_options={"timeout": 6500})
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
        # Always generate mathematically verified riddles on the backend so riddles ALWAYS make 100% sense!
        riddle_q, riddle_opts, riddle_ans, riddle_proof = build_chamber_riddle(
            level_number=level_number,
            num_doors=len(doors),
            shuffles_doors=shuffles_doors,
            stays_count=player.stays_count,
            switches_count=player.switches_count,
        )

        now = time.monotonic()
        last_ts = self._last_call_ts.get(session_id, 0.0)
        if self._client is not None and (now - last_ts) >= 1.0:
            self._last_call_ts[session_id] = now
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

            # 1. Try Stateful Gemini Interactions API first
            try:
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
                parsed = GhostStructuredOutput.model_validate_json(interaction.output_text or "")
                return (
                    GhostInteractResponse(
                        mode=mode,
                        dialogue=parsed.dialogue,
                        mood=parsed.mood,
                        subtle_clue=riddle_proof if mode == "riddle" else parsed.subtle_clue,
                        riddle_question=riddle_q if mode == "riddle" else None,
                        riddle_options=riddle_opts if mode == "riddle" else [],
                        riddle_answer_index=riddle_ans if mode == "riddle" else None,
                        bargain=active_bargain if mode == "bargain" else None,
                        source="gemini",
                    ),
                    getattr(interaction, "id", previous_interaction_id),
                )
            except Exception:
                pass

            # 2. Fallback to unary generate_content with structured Pydantic schema
            try:
                gen_res = self._client.models.generate_content(
                    model=self._model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=GHOST_SYSTEM_INSTRUCTION,
                        response_mime_type="application/json",
                        response_schema=GhostStructuredOutput,
                        temperature=0.85,
                        max_output_tokens=260,
                    ),
                )
                parsed = GhostStructuredOutput.model_validate_json(gen_res.text or "")
                return (
                    GhostInteractResponse(
                        mode=mode,
                        dialogue=parsed.dialogue,
                        mood=parsed.mood,
                        subtle_clue=riddle_proof if mode == "riddle" else parsed.subtle_clue,
                        riddle_question=riddle_q if mode == "riddle" else None,
                        riddle_options=riddle_opts if mode == "riddle" else [],
                        riddle_answer_index=riddle_ans if mode == "riddle" else None,
                        bargain=active_bargain if mode == "bargain" else None,
                        source="gemini",
                    ),
                    previous_interaction_id,
                )
            except Exception:
                pass

        fallback = self._fallback_response(
            mode=mode,
            level_number=level_number,
            phase=phase,
            player=player,
            doors=doors,
            probabilities=probabilities,
            active_bargain=active_bargain,
            shuffles_doors=shuffles_doors,
            player_prompt=player_prompt,
            riddle_tuple=(riddle_q, riddle_opts, riddle_ans, riddle_proof),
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
        chosen = next(
            (f"{d.numeral} ({d.title})" for d in doors if d.is_player_choice), "None marked yet"
        )
        revealed = [f"{d.numeral} ({d.title})" for d in doors if d.is_revealed]
        weapon_name = next(
            (i.name for i in player.inventory if i.kind == "weapon" and i.equipped), "bare iron"
        )
        prob_summary = (
            f"Stay={probabilities.stay_fraction} ({probabilities.stay_probability*100:.1f}%), "
            f"Switch={probabilities.switch_fraction} ({probabilities.switch_each_probability*100:.1f}%)"
            if probabilities
            else f"Prior 1/{len(doors)} across {len(doors)} doors."
        )
        bargain_summary = (
            f"{active_bargain.title}: {active_bargain.cost_label} -> {active_bargain.reward_label}"
            if active_bargain
            else "No active blood ledger on this floor."
        )
        return (
            f"Mode: {mode.upper()} | Depth {level_number}: {level_name} | Phase: {phase}\n"
            f"Pilgrim: HP {player.hp}/{player.max_hp}, Endurance {player.stamina}/{player.max_stamina}, "
            f"Weapon={weapon_name}, Stays={player.stays_count}, Switches={player.switches_count}, "
            f"Beasts Slain={player.monsters_slain}\n"
            f"Doors ({len(doors)}, Shuffling={shuffles_doors}): Marked={chosen}, Banished={revealed}\n"
            f"Exact Odds: {prob_summary}\n"
            f"Bargain: {bargain_summary}\n"
            f"Pilgrim's Question: {player_prompt or '(approaches silently with lantern raised)'}"
        )

    def _fallback_response(
        self,
        *,
        mode: GhostMode,
        level_number: int,
        phase: str,
        player: PlayerStats,
        doors: list[PublicDoorState],
        probabilities: Optional[ProbabilityBreakdown],
        active_bargain: Optional[BargainOffer],
        shuffles_doors: bool,
        player_prompt: Optional[str],
        riddle_tuple: tuple[str, list[str], int, str],
    ) -> GhostInteractResponse:
        n = len(doors)
        q, opts, ans, proof = riddle_tuple

        if mode == "riddle":
            return GhostInteractResponse(
                mode="riddle",
                dialogue=(
                    "Solve my threshold calculus, lantern-bearer: answer true and I shall mark one false beast-door "
                    "with an Omen Warning; answer false and the stone drinks ten drops of your blood."
                ),
                mood="amused",
                subtle_clue=proof,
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
                    subtle_clue=f"Toll: {active_bargain.cost_label}  ·  Boon: {active_bargain.reward_label}",
                    bargain=active_bargain,
                    source="fallback",
                )
            return GhostInteractResponse(
                mode="bargain",
                dialogue=(
                    "On Depth I, I ask no blood—only that you learn what claws wait behind stubbornness. "
                    "Reach Depth II, and my crimson ledger opens."
                ),
                mood="cryptic",
                subtle_clue="Blood Pacts unlock from Depth II onward (extra door reveals, silver rapiers, or healing wards).",
                bargain=active_bargain,
                source="fallback",
            )

        # Rich, reactive WHISPER mode tailored to player prompt, vitals, habits & door state!
        q_lower = (player_prompt or "").lower()
        unopened = [d for d in doors if not d.is_revealed and not d.is_opened]
        chosen_door = next((d for d in doors if d.is_player_choice), None)

        if "monster" in q_lower or "fight" in q_lower or "kill" in q_lower:
            return GhostInteractResponse(
                mode="whisper",
                dialogue=(
                    "Hear that slow iron scraping? When a guardian charges a Lethal Cleave, do NOT swing wildly—"
                    "raise your Iron Ward to parry its blade and riposte into its ribs."
                ),
                mood="ominous",
                subtle_clue="Combat Tip: Use Iron Ward (Defend) whenever a monster telegraphs LETHAL CLEAVE to parry & stagger!",
                source="fallback",
            )

        if "switch" in q_lower or "stay" in q_lower or "which" in q_lower:
            if probabilities and chosen_door:
                return GhostInteractResponse(
                    mode="whisper",
                    dialogue=(
                        f"You clutched {chosen_door.numeral} in blind darkness when it held only {probabilities.stay_fraction} of salvation. "
                        f"My reveal was not random—I spared the unchosen arch because I could not open the Key, pouring {probabilities.switch_fraction} into switching."
                    ),
                    mood="amused",
                    subtle_clue=f"Switching wins {probabilities.switch_fraction} ({probabilities.switch_each_probability*100:.1f}%) vs Staying {probabilities.stay_fraction} ({probabilities.stay_probability*100:.1f}%).",
                    source="fallback",
                )

        scars = ""
        if player.hp <= 45:
            scars = f" At {player.hp} Vitality, another unparried ambush will snuff your lantern—drink a phial or solve my Riddle for an Omen first."
        elif player.stays_count >= 2 and player.stays_count > player.switches_count:
            scars = " You have stayed with your first hunch again and again; the Stalkers adore a stubborn guest."
        elif player.monsters_slain >= 2:
            scars = f" {player.monsters_slain} beasts already lie in ash at your boots, yet steel dulls faster than math."

        if phase == "decide_stay_switch" and probabilities and chosen_door:
            if shuffles_doors:
                dialogue = (
                    f"Did dust blind you as the monoliths slid? {chosen_door.numeral} still carries only {probabilities.stay_fraction}, "
                    f"while each unbanished rival arch holds {probabilities.switch_fraction}—raise your lantern if you lost its rune.{scars}"
                )
                clue = f"Moving Doors: {chosen_door.numeral} = {probabilities.stay_fraction} | Rival = {probabilities.switch_fraction}. Use 'Raise Lantern' in the ritual if veiled."
            else:
                rival_names = ", ".join(d.numeral for d in unopened if not d.is_player_choice)
                dialogue = (
                    f"Listen at the seam of {chosen_door.numeral}: holding it leaves a {100 - probabilities.stay_probability*100:.0f}% chance of teeth in the dark. "
                    f"Forsaking it for {rival_names} lifts the Sanctuary Key to {probabilities.switch_fraction}.{scars}"
                )
                clue = f"Tactical Read: Stay ({chosen_door.numeral}) = {probabilities.stay_fraction} Key | Switch ({rival_names}) = {probabilities.switch_fraction} Key."
            mood = "unsettling" if shuffles_doors else "ominous"
        else:
            dialogue = (
                f"Put your ear to the {n} sealed arches of Depth {level_number}: behind all but one, hungry jaws pace in the dark. "
                f"Solve my Riddle first if you want me to mark a beast's door before you gamble.{scars}"
            )
            clue = "Tip: Open the 'Riddle' tab before unsealing—solving it marks one false door with an Omen Warning!"
            mood = "cryptic"

        return GhostInteractResponse(
            mode="whisper",
            dialogue=dialogue,
            mood=mood,  # type: ignore[arg-type]
            subtle_clue=clue,
            source="fallback",
        )
