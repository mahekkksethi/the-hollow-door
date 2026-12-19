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
    has_monsters: bool = True
    has_bargain: bool = False
    ambient_tint: str = "#b8935e"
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
    hp=54,
    attack=15,
    defence=4,
    agility=8,
    xp_reward=40,
    score_reward=150,
)

MONSTER_SENTINEL = MonsterTemplate(
    id="weeping_sentinel",
    name="Weeping Sentinel",
    title="Armor of Forgotten Oaths",
    silhouette="sentinel",
    hp=76,
    attack=18,
    defence=7,
    agility=7,
    xp_reward=55,
    score_reward=220,
)

MONSTER_CHOIR = MonsterTemplate(
    id="choir_of_teeth",
    name="Choir of Teeth",
    title="Dissonant Reliquary Horror",
    silhouette="choir",
    hp=94,
    attack=21,
    defence=7,
    agility=10,
    xp_reward=75,
    score_reward=290,
)

MONSTER_WARDEN = MonsterTemplate(
    id="abyssal_warden",
    name="Abyssal Warden",
    title="Executioner of the Sixth Seal",
    silhouette="warden",
    hp=118,
    attack=25,
    defence=10,
    agility=12,
    xp_reward=105,
    score_reward=380,
)


DEFAULT_BARGAINS: list[BargainTemplate] = [
    BargainTemplate(
        offer_id="blood_for_sight",
        title="Pact of the Pierced Veil",
        cost_type="hp",
        cost_amount=18,
        cost_label="Bleed 18 Vitality",
        reward_type="extra_reveal",
        reward_label="The Ghost banishes +1 extra false door on this floor",
        ghost_pitch="Spill warm blood upon the astrolabe, pilgrim, and I shall chain one more monster's door shut before you choose.",
    ),
    BargainTemplate(
        offer_id="breath_for_steel",
        title="Covenant of Pale Iron",
        cost_type="stamina",
        cost_amount=18,
        cost_label="Surrender 18 Endurance",
        reward_type="silver_blade",
        reward_label="Equip Moonlit Rapier (+7 ATK, +2 LCK)",
        ghost_pitch="Your dirk is notched iron. Lend me your breath, and take the silver rapier the last mathematician died holding.",
    ),
    BargainTemplate(
        offer_id="fortune_for_flesh",
        title="Vow of Borrowed Grace",
        cost_type="luck",
        cost_amount=2,
        cost_label="Forfeit 2 Luck",
        reward_type="full_restore",
        reward_label="Heal +45 HP, +30 Endurance & gain Aegis Ward (+4 DEF)",
        ghost_pitch="Give me two grains of your destiny, and I shall stitch your torn cloak and mend your ribs.",
    ),
]


LEVEL_CONFIGS: dict[int, LevelConfig] = {
    1: LevelConfig(
        level_number=1,
        name="LEVEL 1 — THE BEGINNING",
        subtitle="Three Arches · 1 Sanctuary Key · 2 Starving Stalkers",
        num_doors=3,
        reveal_count=1,
        non_prize_pool=["monster", "monster"],
        shuffles_doors=False,
        shuffle_swaps_count=0,
        has_monsters=True,
        has_bargain=False,
        ambient_tint="#b8935e",
        intro_narration=(
            "Three iron-bound doors bar your escape. One holds the Sanctuary Key; behind the other two, "
            "Hollow Stalkers claw at the timber. Mark a door, watch which beast I banish, and choose wisely—wrong doors draw blood."
        ),
        monsters=[MONSTER_STALKER],
    ),
    2: LevelConfig(
        level_number=2,
        name="LEVEL 2 — FOUR ARCHES OF IRON",
        subtitle="Four Doors · Blood Bargains & Lurking Beasts",
        num_doors=4,
        reveal_count=1,
        non_prize_pool=["monster", "monster", "trap"],
        shuffles_doors=False,
        shuffle_swaps_count=0,
        has_monsters=True,
        has_bargain=True,
        ambient_tint="#9a784c",
        intro_narration=(
            "Four arches loom above the astrolabe: one Key, two beasts, and an iron Blood-Snare. "
            "Speak with me to solve an Omen Riddle or sign a Blood Pact before testing 3/8 odds."
        ),
        monsters=[MONSTER_STALKER, MONSTER_SENTINEL],
        bargains=DEFAULT_BARGAINS,
    ),
    3: LevelConfig(
        level_number=3,
        name="LEVEL 3 — THE MOVING DOORS",
        subtitle="Shifting Monoliths · Lose the Sigil, Wake the Sentinel",
        num_doors=3,
        reveal_count=1,
        non_prize_pool=["monster", "monster"],
        shuffles_doors=True,
        shuffle_swaps_count=4,
        has_monsters=True,
        has_bargain=True,
        ambient_tint="#d4af6a",
        intro_narration=(
            "Stone grinds on stone! After I banish one beast, the arches physically trade places in the dust. "
            "Track your rune—for an armored Weeping Sentinel waits behind the false seal."
        ),
        monsters=[MONSTER_SENTINEL],
        bargains=DEFAULT_BARGAINS,
    ),
    4: LevelConfig(
        level_number=4,
        name="LEVEL 4 — GAUNTLET OF THORNS",
        subtitle="Four Shuffling Doors · Sentinels & Blood-Snares",
        num_doors=4,
        reveal_count=1,
        non_prize_pool=["monster", "monster", "trap"],
        shuffles_doors=True,
        shuffle_swaps_count=5,
        has_monsters=True,
        has_bargain=True,
        ambient_tint="#992228",
        intro_narration=(
            "Four monoliths grind across the dais while chains rattle behind the oak. "
            "Scavenge the reliquary and time your Iron Ward if a Sentinel breaks loose."
        ),
        monsters=[MONSTER_SENTINEL, MONSTER_CHOIR],
        bargains=DEFAULT_BARGAINS,
    ),
    5: LevelConfig(
        level_number=5,
        name="LEVEL 5 — THE BARGAIN",
        subtitle="Five Shuffling Doors · Choir of Teeth & Sacrificial Pacts",
        num_doors=5,
        reveal_count=1,
        non_prize_pool=["monster", "monster", "trap", "monster"],
        shuffles_doors=True,
        shuffle_swaps_count=5,
        has_monsters=True,
        has_bargain=True,
        ambient_tint="#c4343b",
        intro_narration=(
            "Five towering seals encircle the altar, four of them lethal. "
            "Without a Blood Pact or Omen Riddle to narrow the dark, even switching leaves peril in your path."
        ),
        monsters=[MONSTER_CHOIR, MONSTER_WARDEN],
        bargains=DEFAULT_BARGAINS,
    ),
}


def get_level_config(level_number: int) -> LevelConfig:
    """Return configured level or dynamically scale endless Hollow levels (Level 6+)."""
    if level_number in LEVEL_CONFIGS:
        return LEVEL_CONFIGS[level_number]

    num_doors = min(6, 5 + (level_number - 6) // 2)
    reveal_count = 2
    non_prize_count = num_doors - 1
    base_pool: list[DoorOutcomeType] = ["monster", "monster", "trap", "monster", "cache"]
    pool = [base_pool[i % len(base_pool)] for i in range(non_prize_count)]

    return LevelConfig(
        level_number=level_number,
        name=f"LEVEL {level_number} — THE DEEP HOLLOW",
        subtitle=f"{num_doors} Shuffling Arches · {reveal_count} Reveals · Warden's Abyss",
        num_doors=num_doors,
        reveal_count=reveal_count,
        non_prize_pool=pool,
        shuffles_doors=True,
        shuffle_swaps_count=min(7, 5 + (level_number - 5)),
        has_monsters=True,
        has_bargain=True,
        ambient_tint="#992228",
        intro_narration=(
            f"Depth {level_number}. Six seals groan under the Abyssal Warden's weight; "
            f"every error in tracking or probability is paid in lifeblood."
        ),
        monsters=[MONSTER_CHOIR, MONSTER_WARDEN],
        bargains=DEFAULT_BARGAINS,
    )


def build_level_pickups(level_number: int) -> list[ExplorePickup]:
    """Generate interactive environmental objects in the walkable Phaser chamber."""
    pickups: list[ExplorePickup] = [
        ExplorePickup(
            pickup_id=f"L{level_number}_lore",
            name="Inscribed Stele",
            kind="lore",
            x=250,
            y=415,
            description="An ancient obelisk carved by fallen pilgrims with survival tallies.",
        ),
        ExplorePickup(
            pickup_id=f"L{level_number}_chest",
            name="Tarnished Reliquary",
            kind="chest",
            x=670,
            y=415,
            description="An iron-strapped coffer holding steel, wards, or healing phials.",
        ),
    ]
    if level_number >= 2:
        pickups.append(
            ExplorePickup(
                pickup_id=f"L{level_number}_shrine",
                name="Brazier of Silver Ash",
                kind="shrine",
                x=460,
                y=445,
                description=" consecrated ember cauldron restoring Vitality and Endurance.",
            )
        )
    return pickups
