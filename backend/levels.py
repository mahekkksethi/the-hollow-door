from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal
from backend.models import DoorOutcomeType, ExplorePickup, LevelPublicInfo


DOOR_CATALOG: list[tuple[str, str, str]] = [
    ("I", "Door of Ash", "🜂"),
    ("II", "Door of Mirrors", "🜄"),
    ("III", "Door of Bone", "🜁"),
    ("IV", "Door of Thorns", "🜃"),
    ("V", "Door of Eclipses", "☉"),
    ("VI", "Door of Choirs", "☽"),
    ("VII", "Door of Salt", "⚶"),
    ("VIII", "Door of Glass", "⟁"),
]


@dataclass(frozen=True)
class MonsterTemplate:
    id: str
    name: str
    title: str
    silhouette: Literal["stalker", "sentinel", "choir", "warden"]
    hp: int
    attack: int
    defence: int
    agility: int
    xp_reward: int
    score_reward: int


@dataclass(frozen=True)
class BargainTemplate:
    offer_id: str
    title: str
    cost_type: Literal["hp", "stamina", "luck"]
    cost_amount: int
    cost_label: str
    reward_type: Literal["extra_reveal", "silver_blade", "relic_ward", "full_restore"]
    reward_label: str
    ghost_pitch: str


@dataclass(frozen=True)
class LevelConfig:
    level_number: int
    name: str
    subtitle: str
    num_doors: int
    reveal_count: int
    non_prize_pool: list[DoorOutcomeType]
    shuffles_doors: bool = False
    shuffle_swaps_count: int = 0
    has_monsters: bool = False
    has_bargain: bool = False
    ambient_tint: str = "#7c3aed"
    corridor_width: int = 920
    corridor_height: int = 560
    intro_narration: str = ""
    monsters: list[MonsterTemplate] = field(default_factory=list)
    bargains: list[BargainTemplate] = field(default_factory=list)

    def to_public(self) -> LevelPublicInfo:
        return LevelPublicInfo(
            level_number=self.level_number,
            name=self.name,
            subtitle=self.subtitle,
            num_doors=self.num_doors,
            reveal_count=self.reveal_count,
            shuffles_doors=self.shuffles_doors,
            shuffle_swaps_count=self.shuffle_swaps_count,
            has_monsters=self.has_monsters,
            has_bargain=self.has_bargain,
            ambient_tint=self.ambient_tint,
            corridor_width=self.corridor_width,
            corridor_height=self.corridor_height,
            intro_narration=self.intro_narration,
        )


MONSTER_STALKER = MonsterTemplate(
    id="hollow_stalker",
    name="Hollow Stalker",
    title="Hound of the False Threshold",
    silhouette="stalker",
    hp=48,
    attack=13,
    defence=4,
    agility=8,
    xp_reward=35,
    score_reward=140,
)

MONSTER_SENTINEL = MonsterTemplate(
    id="weeping_sentinel",
    name="Weeping Sentinel",
    title="Armor of Forgotten Oaths",
    silhouette="sentinel",
    hp=68,
    attack=16,
    defence=7,
    agility=6,
    xp_reward=50,
    score_reward=200,
)

MONSTER_CHOIR = MonsterTemplate(
    id="choir_of_teeth",
    name="Choir of Teeth",
    title="Dissonant Remnant",
    silhouette="choir",
    hp=82,
    attack=19,
    defence=6,
    agility=10,
    xp_reward=70,
    score_reward=260,
)

MONSTER_WARDEN = MonsterTemplate(
    id="abyssal_warden",
    name="Abyssal Warden",
    title="Keeper of the Sixth Seal",
    silhouette="warden",
    hp=105,
    attack=22,
    defence=9,
    agility=11,
    xp_reward=95,
    score_reward=340,
)


DEFAULT_BARGAINS: list[BargainTemplate] = [
    BargainTemplate(
        offer_id="blood_for_sight",
        title="Pact of the Pierced Veil",
        cost_type="hp",
        cost_amount=18,
        cost_label="Sacrifice 18 HP",
        reward_type="extra_reveal",
        reward_label="The Ghost reveals +1 additional false door this floor",
        ghost_pitch="Bleed a little upon the threshold, wanderer, and I shall extinguish one more lie before you choose.",
    ),
    BargainTemplate(
        offer_id="breath_for_steel",
        title="Covenant of Pale Iron",
        cost_type="stamina",
        cost_amount=15,
        cost_label="Drain 15 Stamina",
        reward_type="silver_blade",
        reward_label="Receive Moonlit Rapier (+7 ATK, +2 LCK)",
        ghost_pitch="Your breath grows ragged anyway. Lend me your warmth, and take the blade the last pilgrim dropped.",
    ),
    BargainTemplate(
        offer_id="fortune_for_flesh",
        title="Vow of Borrowed Grace",
        cost_type="luck",
        cost_amount=2,
        cost_label="Forfeit 2 Luck",
        reward_type="full_restore",
        reward_label="Restore +45 HP, +30 Stamina & gain Aegis Ward (+4 DEF)",
        ghost_pitch="Surrender a sliver of destiny. In return, I stitch your wounds with silver thread.",
    ),
]


LEVEL_CONFIGS: dict[int, LevelConfig] = {
    1: LevelConfig(
        level_number=1,
        name="LEVEL 1 — THE BEGINNING",
        subtitle="Three Stationary Doors · Classical Monty Hall",
        num_doors=3,
        reveal_count=1,
        non_prize_pool=["empty", "empty"],
        shuffles_doors=False,
        shuffle_swaps_count=0,
        has_monsters=False,
        has_bargain=False,
        ambient_tint="#7c3aed",
        intro_narration=(
            "Cold flagstoneshum beneath your boots. Ahead stand three runic doors—one hides the Sanctuary Key, "
            "two open only onto ash. Choose a door, listen as the Ghost unveils a hollow path, and decide: Stay or Switch."
        ),
    ),
    2: LevelConfig(
        level_number=2,
        name="LEVEL 2 — MORE THAN THREE",
        subtitle="Four Doors · Shifting Odds & Hidden Caches",
        num_doors=4,
        reveal_count=1,
        non_prize_pool=["empty", "empty", "cache"],
        shuffles_doors=False,
        shuffle_swaps_count=0,
        has_monsters=False,
        has_bargain=False,
        ambient_tint="#6366f1",
        intro_narration=(
            "The corridor widens. Four monoliths now bar your ascent. With one false door unveiled, "
            "how much probability flows into each remaining threshold?"
        ),
    ),
    3: LevelConfig(
        level_number=3,
        name="LEVEL 3 — THE MOVING DOORS",
        subtitle="Permutation Trial · Track Identity Beyond Position",
        num_doors=3,
        reveal_count=1,
        non_prize_pool=["empty", "trap"],
        shuffles_doors=True,
        shuffle_swaps_count=4,
        has_monsters=False,
        has_bargain=False,
        ambient_tint="#a855f7",
        intro_narration=(
            "Stone grinds against stone. In this chamber, doors refuse to keep their places. "
            "Remember the sigil you claimed—probability belongs to the door's identity, never where it stands."
        ),
    ),
    4: LevelConfig(
        level_number=4,
        name="LEVEL 4 — THE FIRST ENCOUNTER",
        subtitle="Blood in the Dark · Monsters Behind False Doors",
        num_doors=4,
        reveal_count=1,
        non_prize_pool=["monster", "monster", "cache"],
        shuffles_doors=False,
        shuffle_swaps_count=0,
        has_monsters=True,
        has_bargain=False,
        ambient_tint="#dc2626",
        intro_narration=(
            "Claws scrape behind carved oak. False thresholds no longer forgive—something hungry waits in the dark. "
            "Gather supplies in the hall before testing fate."
        ),
        monsters=[MONSTER_STALKER, MONSTER_SENTINEL],
    ),
    5: LevelConfig(
        level_number=5,
        name="LEVEL 5 — THE BARGAIN",
        subtitle="Five Doors · Blood Pacts & Strategic Sacrifices",
        num_doors=5,
        reveal_count=1,
        non_prize_pool=["monster", "trap", "empty", "cache"],
        shuffles_doors=True,
        shuffle_swaps_count=4,
        has_monsters=True,
        has_bargain=True,
        ambient_tint="#d97706",
        intro_narration=(
            "Five towering seals surround the Ghost's altar. Before the veil parts, the Ghost offers a pact—"
            "every certainty in the Hollow carries a price."
        ),
        monsters=[MONSTER_SENTINEL, MONSTER_CHOIR],
        bargains=DEFAULT_BARGAINS,
    ),
}


def get_level_config(level_number: int) -> LevelConfig:
    """Return configured level or dynamically scale endless Hollow levels (Level 6+)."""
    if level_number in LEVEL_CONFIGS:
        return LEVEL_CONFIGS[level_number]

    # Level 6+ procedural scaling — THE DEEP HOLLOW
    num_doors = min(6, 5 + (level_number - 6) // 2)
    reveal_count = 2
    non_prize_count = num_doors - 1
    base_pool: list[DoorOutcomeType] = ["monster", "monster", "trap", "cache", "empty"]
    pool = [base_pool[i % len(base_pool)] for i in range(non_prize_count)]

    return LevelConfig(
        level_number=level_number,
        name=f"LEVEL {level_number} — THE DEEP HOLLOW",
        subtitle=f"{num_doors} Shuffling Doors · {reveal_count} Reveals · Abyssal Peril",
        num_doors=num_doors,
        reveal_count=reveal_count,
        non_prize_pool=pool,
        shuffles_doors=True,
        shuffle_swaps_count=min(7, 4 + (level_number - 5)),
        has_monsters=True,
        has_bargain=True,
        ambient_tint="#9333ea",
        intro_narration=(
            f"Depth {level_number} of the Hollow. Architecture bends inward; {num_doors} ancient seals hum with malice, "
            f"and the Ghost unveils {reveal_count} voids before permuting space itself."
        ),
        monsters=[MONSTER_CHOIR, MONSTER_WARDEN],
        bargains=DEFAULT_BARGAINS,
    )


def build_level_pickups(level_number: int) -> list[ExplorePickup]:
    """Generate interactive environmental objects in the walkable Phaser corridor."""
    pickups: list[ExplorePickup] = [
        ExplorePickup(
            pickup_id=f"L{level_number}_lore",
            name="Inscribed Stele",
            kind="lore",
            x=250,
            y=415,
            description="An eroded tablet recording the fates of previous mathematicians.",
        ),
        ExplorePickup(
            pickup_id=f"L{level_number}_chest",
            name="Tarnished Reliquary",
            kind="chest",
            x=670,
            y=415,
            description="A silver-bound coffer holding provisions for the trial ahead.",
        ),
    ]
    if level_number >= 3:
        pickups.append(
            ExplorePickup(
                pickup_id=f"L{level_number}_shrine",
                name="Brazier of Silver Ash",
                kind="shrine",
                x=460,
                y=445,
                description="Warmth lingers in the embers, restoring breath and resolve.",
            )
        )
    return pickups
