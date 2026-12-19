from __future__ import annotations

import random
from typing import Optional

from backend.levels import BargainTemplate, MonsterTemplate
from backend.models import InventoryItem, MonsterState, PlayerStats

INTENT_CLEAVE = "LETHAL CLEAVE CHARGING — Brace with Iron Ward to Parry & Riposte!"
INTENT_LUNGE = "RAVENOUS LUNGE — Claws raised for a swift threshold strike."
INTENT_SHROUD = "ABYSSAL HOWL — Preparing to rend flesh and drain Endurance (-8 END)."


def create_starting_player() -> PlayerStats:
    """Initialize pilgrim with starter dirk and healing draught."""
    return PlayerStats(
        hp=100,
        max_hp=100,
        stamina=60,
        max_stamina=60,
        attack=14,
        defence=6,
        luck=5,
        xp=0,
        level=1,
        score=0,
        inventory=[
            InventoryItem(
                id="rusted_lantern_blade",
                name="Lantern-Bearer's Dirk",
                kind="weapon",
                description="Notched pilgrim steel (+3 ATK).",
                attack_bonus=3,
                equipped=True,
            ),
            InventoryItem(
                id="vial_amber_tonic_1",
                name="Amber Draught",
                kind="consumable",
                description="Restores 32 HP and 16 Endurance.",
                heal_amount=32,
                stamina_amount=16,
            ),
        ],
    )


def effective_attack(player: PlayerStats) -> int:
    bonus = sum(
        item.attack_bonus for item in player.inventory if item.equipped or item.kind == "relic"
    )
    return player.attack + bonus


def effective_defence(player: PlayerStats) -> int:
    bonus = sum(
        item.defence_bonus for item in player.inventory if item.equipped or item.kind == "relic"
    )
    return player.defence + bonus


def effective_luck(player: PlayerStats) -> int:
    bonus = sum(
        item.luck_bonus for item in player.inventory if item.equipped or item.kind == "relic"
    )
    return max(0, player.luck + bonus)


def calculate_escape_probability(player: PlayerStats, monster_agility: int) -> float:
    """Calculate escape chance from stamina, luck, and monster agility (clamped 20%..88%)."""
    stamina_ratio = player.stamina / max(1, player.max_stamina)
    luck_factor = effective_luck(player) * 0.022
    agility_penalty = monster_agility * 0.032
    raw = 0.38 + (stamina_ratio * 0.38) + luck_factor - agility_penalty
    return round(max(0.20, min(0.88, raw)), 2)


def spawn_monster(template: MonsterTemplate, player: PlayerStats) -> MonsterState:
    return MonsterState(
        id=template.id,
        name=template.name,
        title=template.title,
        silhouette=template.silhouette,
        hp=template.hp,
        max_hp=template.hp,
        attack=template.attack,
        defence=template.defence,
        agility=template.agility,
        xp_reward=template.xp_reward,
        score_reward=template.score_reward,
        intent=INTENT_LUNGE,
        escape_probability=calculate_escape_probability(player, template.agility),
    )


def check_level_up(player: PlayerStats, log: list[str]) -> None:
    """Grant persistent stat growth every 60 XP."""
    while player.xp >= player.level * 60:
        player.xp -= player.level * 60
        player.level += 1
        player.max_hp += 14
        player.hp = min(player.max_hp, player.hp + 18)
        player.max_stamina += 8
        player.stamina = min(player.max_stamina, player.stamina + 14)
        player.attack += 3
        player.defence += 2
        player.luck += 1
        log.append(
            f"Ascension! Reached Pilgrim Rank {player.level} (+14 Max HP, +3 ATK, +2 DEF, +1 LCK)."
        )


def use_or_equip_item(player: PlayerStats, item_id: str) -> tuple[bool, str]:
    target: Optional[InventoryItem] = next((i for i in player.inventory if i.id == item_id), None)
    if not target:
        return False, "Item not found in your satchel."

    if target.kind == "weapon":
        for item in player.inventory:
            if item.kind == "weapon":
                item.equipped = item.id == target.id
        return (
            True,
            f"Equipped {target.name} (+{target.attack_bonus} ATK, +{target.defence_bonus} DEF).",
        )

    if target.kind == "consumable":
        old_hp, old_stam = player.hp, player.stamina
        player.hp = min(player.max_hp, player.hp + target.heal_amount)
        player.stamina = min(player.max_stamina, player.stamina + target.stamina_amount)
        player.inventory = [i for i in player.inventory if i.id != target.id]
        healed = player.hp - old_hp
        restored = player.stamina - old_stam
        return True, f"Drank {target.name}: restored +{healed} HP and +{restored} Endurance."

    return False, f"{target.name} bestows its ward passively."


def resolve_combat_turn(
    player: PlayerStats,
    monster: MonsterState,
    action: str,
    item_id: Optional[str] = None,
    rng: Optional[random.Random] = None,
) -> tuple[str, list[str]]:
    """
    Execute one backend-authoritative tactical combat round with telegraphed enemy intents:
    - Parrying a LETHAL CLEAVE with 'defend' triggers an Iron Riposte & weakens enemy defence!
    - Failing to defend against LETHAL CLEAVE inflicts heavy 1.65x damage!
    - Escaping ('run') costs stamina and scrapes HP while slamming the threshold grate.
    """
    r = rng or random.Random()
    messages: list[str] = []
    defending = False
    was_charging_cleave = "LETHAL CLEAVE" in monster.intent
    was_shroud = "ABYSSAL HOWL" in monster.intent

    if action == "attack":
        stam_cost = 7
        exhausted_penalty = 0.70 if player.stamina < stam_cost else 1.0
        player.stamina = max(0, player.stamina - stam_cost)

        atk = effective_attack(player)
        luck = effective_luck(player)
        is_crit = r.random() < min(0.42, 0.10 + luck * 0.022)
        variance = r.randint(-2, 3)
        raw_dmg = max(4, int((atk - monster.defence * 0.55 + variance) * exhausted_penalty))
        if is_crit:
            raw_dmg = int(raw_dmg * 1.55)

        monster.hp = max(0, monster.hp - raw_dmg)
        crit_tag = " CRITICAL CLEAVE!" if is_crit else ""
        exhaust_tag = " (winded)" if exhausted_penalty < 1.0 else ""
        messages.append(f"You strike {monster.name}{exhaust_tag} for {raw_dmg} damage!{crit_tag}")

    elif action == "defend":
        defending = True
        restored = min(player.max_stamina - player.stamina, 18)
        player.stamina += restored
        if was_charging_cleave:
            riposte = max(7, effective_attack(player) // 2 + 4)
            monster.hp = max(0, monster.hp - riposte)
            monster.defence = max(0, monster.defence - 2)
            messages.append(
                f"IRON PARRY! You deflect {monster.name}'s Lethal Cleave, riposte for {riposte} damage (-2 Monster DEF), and recover +{restored} Endurance!"
            )
        else:
            messages.append(
                f"You brace behind your Iron Ward, steadying your breath (+{restored} Endurance)."
            )

    elif action == "run":
        escape_chance = calculate_escape_probability(player, monster.agility)
        player.stamina = max(0, player.stamina - 12)
        roll = r.random()
        if roll < escape_chance:
            scrape = min(player.hp - 1, 6) if player.hp > 6 else 0
            player.hp -= scrape
            scrape_note = f", taking -{scrape} graze HP" if scrape > 0 else ""
            messages.append(
                f"You wrench the iron grate open and slip into the dark ({int(escape_chance * 100)}% odds{scrape_note})!"
            )
            return "escaped", messages
        messages.append(
            f"Escape failed ({int(escape_chance * 100)}% odds)! {monster.name} drags you back from the threshold!"
        )

    elif action == "use_item":
        if not item_id:
            messages.append("No item selected.")
            return "ongoing", messages
        ok, msg = use_or_equip_item(player, item_id)
        messages.append(msg)
        if not ok:
            return "ongoing", messages
    else:
        messages.append("Unrecognized combat maneuver.")
        return "ongoing", messages

    # Check if monster fell (including from an Iron Parry riposte!)
    if monster.hp <= 0:
        player.monsters_slain += 1
        player.xp += monster.xp_reward
        player.score += monster.score_reward
        player.stamina = min(player.max_stamina, player.stamina + 12)
        messages.append(
            f"{monster.name} collapses into ash and iron! Claimed its Threshold Key (+{monster.xp_reward} XP, +{monster.score_reward} Score)."
        )
        check_level_up(player, messages)
        return "victory", messages

    # Monster Counterattack based on telegraphed intent
    p_def = effective_defence(player)
    variance = r.randint(-2, 3)

    if was_charging_cleave:
        if defending:
            incoming = max(2, int((monster.attack * 0.30) - p_def * 0.5))
            messages.append(
                f"{monster.name} staggers off your shield, dealing only {incoming} glancing damage!"
            )
        else:
            heavy_raw = int(monster.attack * 1.65) + variance
            incoming = max(9, int(heavy_raw - p_def * 0.55))
            messages.append(
                f"UNBLOCKED LETHAL CLEAVE! {monster.name} slams you into the stone for {incoming} heavy damage!"
            )
    elif was_shroud:
        incoming = max(3, int(monster.attack * 0.85 - p_def * (1.2 if defending else 0.55) + variance))
        if defending:
            incoming = max(2, int(incoming * 0.5))
        stam_drain = 4 if defending else 8
        player.stamina = max(0, player.stamina - stam_drain)
        messages.append(
            f"{monster.name}'s Abyssal Howl chills your lungs for {incoming} damage and -{stam_drain} Endurance!"
        )
    else:
        mitigation = p_def * (1.35 if defending else 0.60)
        incoming = max(3, int(monster.attack - mitigation + variance))
        if defending:
            incoming = max(1, int(incoming * 0.45))
        stance_note = " (blunted by Iron Ward)" if defending else ""
        messages.append(f"{monster.name} rakes you for {incoming} damage{stance_note}!")

    player.hp = max(0, player.hp - incoming)

    # Choose next turn's telegraphed intent
    if not was_charging_cleave and r.random() < 0.48:
        monster.intent = INTENT_CLEAVE
    elif r.random() < 0.35:
        monster.intent = INTENT_SHROUD
    else:
        monster.intent = INTENT_LUNGE

    monster.escape_probability = calculate_escape_probability(player, monster.agility)

    if player.hp <= 0:
        messages.append("Your oil lantern shatters across the flagstones. The Hollow claims your name.")
        return "defeat", messages

    return "ongoing", messages


def apply_bargain(player: PlayerStats, template: BargainTemplate) -> tuple[bool, str, bool]:
    """Apply backend-validated Bargain costs and rewards."""
    if template.cost_type == "hp":
        if player.hp <= template.cost_amount + 5:
            return False, "Your lifeblood is too faint to survive this pact.", False
        player.hp -= template.cost_amount
    elif template.cost_type == "stamina":
        if player.stamina < template.cost_amount:
            return False, "You lack the Endurance required to seal this covenant.", False
        player.stamina -= template.cost_amount
    elif template.cost_type == "luck":
        if player.luck < template.cost_amount:
            return False, "Even fate has nothing left to borrow from you.", False
        player.luck -= template.cost_amount

    player.bargains_struck += 1
    player.score += 75

    if template.reward_type == "extra_reveal":
        return True, "Blood seals the astrolabe: the Ghost vows to banish +1 extra false door!", True

    if template.reward_type == "silver_blade":
        for item in player.inventory:
            if item.kind == "weapon":
                item.equipped = False
        player.inventory.append(
            InventoryItem(
                id=f"moonlit_rapier_{player.bargains_struck}",
                name="Moonlit Rapier",
                kind="weapon",
                description="Forged from pale vow-silver (+7 ATK, +2 LCK).",
                attack_bonus=7,
                luck_bonus=2,
                equipped=True,
            )
        )
        return (
            True,
            "Cold vow-silver forms in your grip: Moonlit Rapier equipped (+7 ATK, +2 LCK)!",
            False,
        )

    if template.reward_type == "full_restore":
        player.hp = min(player.max_hp, player.hp + 45)
        player.stamina = min(player.max_stamina, player.stamina + 30)
        player.inventory.append(
            InventoryItem(
                id=f"aegis_ward_{player.bargains_struck}",
                name="Aegis of Borrowed Grace",
                kind="relic",
                description="Passive bronze ward woven by the Ghost (+4 DEF).",
                defence_bonus=4,
            )
        )
        return (
            True,
            "Bronze thread stitches your wounds (+45 HP, +30 Endurance) and grants Aegis Ward (+4 DEF)!",
            False,
        )

    return True, "The covenant is etched into stone.", False
