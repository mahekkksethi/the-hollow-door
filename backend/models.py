from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


DoorOutcomeType = Literal["prize", "empty", "monster", "cache", "trap"]
RoundPhase = Literal["pick_initial", "decide_stay_switch", "combat", "resolved", "game_over"]
GhostMode = Literal["whisper", "riddle", "bargain"]
CombatActionType = Literal["attack", "defend", "run", "use_item"]


class InventoryItem(BaseModel):
    id: str
    name: str
    kind: Literal["weapon", "consumable", "relic"]
    description: str
    attack_bonus: int = 0
    defence_bonus: int = 0
    heal_amount: int = 0
    stamina_amount: int = 0
    luck_bonus: int = 0
    equipped: bool = False


class PlayerStats(BaseModel):
    hp: int = 100
    max_hp: int = 100
    stamina: int = 60
    max_stamina: int = 60
    attack: int = 14
    defence: int = 6
    luck: int = 5
    xp: int = 0
    level: int = 1
    score: int = 0
    floors_cleared: int = 0
    stays_count: int = 0
    switches_count: int = 0
    prizes_found: int = 0
    monsters_slain: int = 0
    bargains_struck: int = 0
    inventory: list[InventoryItem] = Field(default_factory=list)


class ShuffleSwap(BaseModel):
    step: int
    pos_a: int
    pos_b: int
    door_a_id: str
    door_b_id: str


class PublicDoorState(BaseModel):
    door_id: str
    numeral: str
    title: str
    sigil: str
    position: int
    is_player_choice: bool = False
    is_revealed: bool = False
    is_opened: bool = False
    revealed_hint: Optional[str] = None
    outcome: Optional[DoorOutcomeType] = None


class ProbabilityBreakdown(BaseModel):
    total_doors: int
    revealed_count: int
    remaining_unopened: int
    stay_probability: float
    switch_each_probability: float
    stay_fraction: str
    switch_fraction: str
    optimal_strategy: Literal["switch", "stay", "equal"]
    explanation: str


class MonsterState(BaseModel):
    id: str
    name: str
    title: str
    silhouette: Literal["stalker", "sentinel", "choir", "warden"]
    hp: int
    max_hp: int
    attack: int
    defence: int
    agility: int
    xp_reward: int
    score_reward: int
    intent: str
    escape_probability: float


class BargainOffer(BaseModel):
    offer_id: str
    title: str
    cost_label: str
    reward_label: str
    ghost_pitch: str
    accepted: bool = False
    declined: bool = False


class ExplorePickup(BaseModel):
    pickup_id: str
    name: str
    kind: Literal["shrine", "chest", "lore"]
    x: int
    y: int
    collected: bool = False
    description: str


class LevelPublicInfo(BaseModel):
    level_number: int
    name: str
    subtitle: str
    num_doors: int
    reveal_count: int
    shuffles_doors: bool
    shuffle_swaps_count: int
    has_monsters: bool
    has_bargain: bool
    ambient_tint: str
    corridor_width: int
    corridor_height: int
    intro_narration: str


class PublicGameSession(BaseModel):
    session_id: str
    phase: RoundPhase
    level: LevelPublicInfo
    player: PlayerStats
    doors: list[PublicDoorState]
    initial_door_id: Optional[str] = None
    final_door_id: Optional[str] = None
    did_switch: Optional[bool] = None
    shuffle_history: list[ShuffleSwap] = Field(default_factory=list)
    probabilities: Optional[ProbabilityBreakdown] = None
    active_monster: Optional[MonsterState] = None
    active_bargain: Optional[BargainOffer] = None
    pickups: list[ExplorePickup] = Field(default_factory=list)
    combat_log: list[str] = Field(default_factory=list)
    round_summary: Optional[str] = None
    ghost_line: str = ""
    ghost_mood: Literal["cryptic", "amused", "unsettling", "ominous", "merciful"] = "cryptic"
    ai_online: bool = False
    game_mode: GameModeType = "descent"


GameModeType = Literal["descent", "explore", "gauntlet"]


class StartSessionRequest(BaseModel):
    start_level: int = Field(default=1, ge=1, le=10)
    mode: GameModeType = "descent"


class PickDoorRequest(BaseModel):
    door_id: str


class ResolveDoorRequest(BaseModel):
    door_id: str


class CombatActionRequest(BaseModel):
    action: CombatActionType
    item_id: Optional[str] = None


class CollectPickupRequest(BaseModel):
    pickup_id: str


class UseItemRequest(BaseModel):
    item_id: str


class BargainDecisionRequest(BaseModel):
    accept: bool


class GhostInteractRequest(BaseModel):
    mode: GhostMode
    player_prompt: Optional[str] = None


class GhostStructuredOutput(BaseModel):
    dialogue: str = Field(
        description="The Ghost's atmospheric dark-fantasy spoken line (2-4 concise sentences)."
    )
    mood: Literal["cryptic", "amused", "unsettling", "ominous", "merciful"] = Field(
        description="Emotional register of the Ghost."
    )
    subtle_clue: str = Field(
        description="A poetic psychological or probabilistic reflection that NEVER reveals hidden door outcomes directly."
    )
    riddle_question: Optional[str] = Field(
        default=None,
        description="If mode is riddle, a short probability or logic riddle grounded in the current room.",
    )
    riddle_options: list[str] = Field(
        default_factory=list,
        description="If mode is riddle, 3 short answer choices.",
    )
    riddle_answer_index: Optional[int] = Field(
        default=None,
        description="0-based index of the true riddle answer if riddle_options are present.",
    )


class GhostInteractResponse(BaseModel):
    mode: GhostMode
    dialogue: str
    mood: Literal["cryptic", "amused", "unsettling", "ominous", "merciful"]
    subtle_clue: str
    riddle_question: Optional[str] = None
    riddle_options: list[str] = Field(default_factory=list)
    riddle_answer_index: Optional[int] = None
    bargain: Optional[BargainOffer] = None
    source: Literal["gemini", "fallback"]


class RiddleOutcomeRequest(BaseModel):
    correct: bool = True


class SimulationRequest(BaseModel):
    num_doors: int = Field(default=3, ge=3, le=10)
    reveal_count: int = Field(default=1, ge=1, le=8)
    trials: int = Field(default=5000, ge=100, le=50000)


class SimulationResponse(BaseModel):
    num_doors: int
    reveal_count: int
    trials: int
    stay_win_rate: float
    switch_win_rate: float
    theoretical_stay: float
    theoretical_switch: float
