from __future__ import annotations

import random
from typing import Optional

from backend.levels import BargainTemplate, MonsterTemplate
from backend.models import InventoryItem, MonsterState, PlayerStats


def create_starting_player() -> PlayerStats:
    """Initialize player with starter gear and healing flask."""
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
                description="Tarnished iron etched with a warding tally (+3 ATK).",
                attack_bonus=3,
                equipped=True,
            ),
            InventoryItem(
                id="vial_amber_tonic_1",
                name="Amber Draught",
                kind="consumable",
                description="Restores 30 HP and 15 Stamina.",
                heal_amount=30,
                stamina_amount=15,
            ),
        ],
    )


def effective_attack(player: PlayerStats) -> int:
    bonus = sum(item.attack_bonus for item in player.inventory if item.equipped or item.kind == "relic")
    return player.attack + bonus


def effective_defence(player: PlayerStats) -> int:
    bonus = sum(item.defence_bonus for item in player.inventory if item.equipped or item.kind == "relic")
    return player.defence + bonus


def effective_luck(player: PlayerStats) -> int:
    bonus = sum(item.luck_bonus for item in player.inventory if item.equipped or item.kind == "relic")
    return max(0, player.luck + bonus)


def calculate_escape_probability(player: PlayerStats, monster_agility: int) -> float:
    """Calculate escape chance from stamina, luck, and monster agility (clamped 20%..90%)."""
    stamina_ratio = player.stamina / max(1, player.max_stamina)
    luck_factor = effective_luck(player) * 0.025
    agility_penalty = monster_agility * 0.03
    raw = 0.42 + (stamina_ratio * 0.38) + luck_factor - agility_penalty
    return round(max(0.20, min(0.90, raw)), 2)


def spawn_monster(template: MonsterTemplate, player: PlayerStats) -> MonsterState:
    intents = [
        "Stalking your lantern light — preparing a lunging strike.",
        "Coiling in the dark — watching for a moment of hesitation.",
        "Raking claws across the stone — poised to rend.",
    ]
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
        intent=intents[0],
        escape_probability=calculate_escape_probability(player, template.agility),
    )


def check_level_up(player: PlayerStats, log: list[str]) -> None:
    """Grant persistent stat growth every 60 XP."""
    while player.xp >= player.level * 60:
        player.xp -= player.level * 60
        player.level += 1
        player.max_hp += 12
        player.hp = min(player.max_hp, player.hp + 16)
        player.max_stamina += 6
        player.stamina = min(player.max_stamina, player.stamina + 12)
        player.attack += 3
        player.defence += 2
        player.luck += 1
        log.append(
            f"Ascension! You reached Character Rank {player.level} (+12 Max HP, +3 ATK, +2 DEF, +1 LCK)."
        )


def use_or_equip_item(player: PlayerStats, item_id: str) -> tuple[bool, str]:
    target: Optional[InventoryItem] = next((i for i in player.inventory if i.id == item_id), None)
    if not target:
        return False, "Item not found in your satchel."

    if target.kind == "weapon":
        for item in player.inventory:
            if item.kind == "weapon":
                item.equipped = item.id == target.id
        return True, f"Equipped {target.name} (+{target.attack_bonus} ATK, +{target.defence_bonus} DEF)."

    if target.kind == "consumable":
        old_hp, old_stam = player.hp, player.stamina
        player.hp = min(player.max_hp, player.hp + target.heal_amount)
        player.stamina = min(player.max_stamina, player.stamina + target.stamina_amount)
        player.inventory = [i for i in player.inventory if i.id != target.id]
        healed = player.hp - old_hp
        restored = player.stamina - old_stam
        return True, f"Consumed {target.name}: restored +{healed} HP and +{restored} Stamina."

    return False, f"{target.name} radiates passive power automatically."


def resolve_combat_turn(
    player: PlayerStats,
    monster: MonsterState,
    action: str,
    item_id: Optional[str] = None,
    rng: Optional[random.Random] = None,
) -> tuple[str, list[str]]:
    """
    Execute one backend-authoritative combat turn.
    Returns (outcome_state, turn_messages) where outcome_state is one of:
    'ongoing', 'victory', 'escaped', 'defeat'.
    """
    r = rng or random.Random()
    messages: list[str] = []
    defending = False

    if action == "attack":
        stam_cost = 6
        exhausted_penalty = 0.75 if player.stamina < stam_cost else 1.0
        player.stamina = max(0, player.stamina - stam_cost)

        atk = effective_attack(player)
        luck = effective_luck(player)
        is_crit = r.random() < min(0.40, 0.08 + luck * 0.02)
        variance = r.randint(-2, 3)
        raw_dmg = max(4, int((atk - monster.defence * 0.55 + variance) * exhausted_penalty))
        if is_crit:
            raw_dmg = int(raw_dmg * 1.55)

        monster.hp = max(0, monster.hp - raw_dmg)
        crit_tag = " CRITICAL STRIKE!" if is_crit else ""
        messages.append(f"You strike the {monster.name} for {raw_dmg} damage!{crit_tag}")

    elif action == "defend":
        defending = True
        restored = min(player.max_stamina - player.stamina, 16)
        player.stamina += restored
        messages.append(f"You raise your guard, bracing behind iron and recovering +{restored} Stamina.")

    elif action == "run":
        escape_chance = calculate_escape_probability(player, monster.agility)
        player.stamina = max(0, player.stamina - 10)
        roll = r.random()
        if roll < escape_chance:
            player.score += 35
            messages.append(
                f"You slip into the mist and slam the iron latch shut! (Escaped — {int(escape_chance * 100)}% odds)."
            )
            return "escaped", messages
        messages.append(
            f"Escape failed ({int(escape_chance * 100)}% odds)! The {monster.name} blocks the threshold!"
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

    # Check if monster was slain
    if monster.hp <= 0:
        player.monsters_slain += 1
        player.xp += monster.xp_reward
        player.score += monster.score_reward
        player.stamina = min(player.max_stamina, player.stamina + 10)
        messages.append(
            f"The {monster.name} dissolves into silver ash! (+{monster.xp_reward} XP, +{monster.score_reward} Score)."
        )
        check_level_up(player, messages)
        return "victory", messages

    # Monster counterattack
    p_def = effective_defence(player)
    variance = r.randint(-2, 3)
    mitigation = p_def * (1.35 if defending else 0.65)
    incoming = max(2, int(monster.attack - mitigation + variance))
    if defending:
        incoming = max(1, int(incoming * 0.45))

    player.hp = max(0, player.hp - incoming)
    stance_note = " (dampened by your guard)" if defending else ""
    messages.append(f"The {monster.name} claws at you for {incoming} damage{stance_note}!")

    intents = [
        "Circling closer — jaws unhinged in silent chorus.",
        "Drawing abyssal breath for a heavy blow.",
        "Flickering between shadows — watching your footing.",
    ]
    monster.intent = r.choice(intents)
    monster.escape_probability = calculate_escape_probability(player, monster.agility)

    if player.hp <= 0:
        messages.append("Your lantern shatters upon the stone. The Hollow claims another name.")
        return "defeat", messages

    return "ongoing", messages


def apply_bargain(player: PlayerStats, template: BargainTemplate) -> tuple[bool, str, bool]:
    """
    Apply backend-validated Bargain costs and rewards.
    Returns (success, summary_message, grants_extra_reveal).
    """
    if template.cost_type == "hp":
        if player.hp <= template.cost_amount + 5:
            return False, "Your lifeblood is too faint to survive this pact.", False
        player.hp -= template.cost_amount
    elif template.cost_type == "stamina":
        if player.stamina < template.cost_amount:
            return False, "You lack the breath required to seal this covenant.", False
        player.stamina -= template.cost_amount
    elif template.cost_type == "luck":
        if player.luck < template.cost_amount:
            return False, "Even fate has nothing left to borrow from you.", False
        player.luck -= template.cost_amount

    player.bargains_struck += 1
    player.score += 65

    if template.reward_type == "extra_reveal":
        return True, "Blood seals the stone: the Ghost vows to unveil +1 extra false door!", True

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
        return True, "Pale steel materializes in your grip: Moonlit Rapier equipped (+7 ATK, +2 LCK)!", False

    if template.reward_type == "full_restore":
        player.hp = min(player.max_hp, player.hp + 45)
        player.stamina = min(player.max_stamina, player.stamina + 30)
        player.inventory.append(
            InventoryItem(
                id=f"aegis_ward_{player.bargains_struck}",
                name="Aegis of Borrowed Grace",
                kind="relic",
                description="Passive ward woven by the Ghost (+4 DEF).",
                defence_bonus=4,
            )
        )
        return True, "Silver thread mends your wounds (+45 HP, +30 Stamina) and grants Aegis Ward (+4 DEF)!", False

    return True, "The pact is etched in ash.", False
