from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
import random
from typing import Optional
import uuid

from fastapi import Body, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.combat import (
    apply_bargain,
    check_level_up,
    create_starting_player,
    resolve_combat_turn,
    spawn_monster,
    use_or_equip_item,
)
from backend.ghost import GhostNarrator
from backend.levels import (
    BargainTemplate,
    DEFAULT_BARGAINS,
    LevelConfig,
    MONSTER_STALKER,
    build_level_pickups,
    get_level_config,
)
from backend.models import (
    BargainDecisionRequest,
    BargainOffer,
    CollectPickupRequest,
    CombatActionRequest,
    ExplorePickup,
    GhostInteractRequest,
    GhostInteractResponse,
    InventoryItem,
    MonsterState,
    PickDoorRequest,
    PlayerStats,
    ProbabilityBreakdown,
    PublicGameSession,
    ResolveDoorRequest,
    RiddleOutcomeRequest,
    RoundPhase,
    ShuffleSwap,
    SimulationRequest,
    SimulationResponse,
    StartSessionRequest,
    UseItemRequest,
)
from backend.probability import (
    InternalDoor,
    compute_probabilities,
    create_doors_for_level,
    host_reveal_doors,
    run_monty_hall_simulation,
    shuffle_door_positions,
)


@dataclass
class InternalSession:
    session_id: str
    phase: RoundPhase
    level_config: LevelConfig
    player: PlayerStats
    doors: list[InternalDoor]
    pickups: list[ExplorePickup]
    initial_door_id: Optional[str] = None
    final_door_id: Optional[str] = None
    did_switch: Optional[bool] = None
    shuffle_history: list[ShuffleSwap] = field(default_factory=list)
    probabilities: Optional[ProbabilityBreakdown] = None
    active_monster: Optional[MonsterState] = None
    bargain_template: Optional[BargainTemplate] = None
    active_bargain: Optional[BargainOffer] = None
    extra_reveal_bonus: int = 0
    combat_log: list[str] = field(default_factory=list)
    round_summary: Optional[str] = None
    ghost_line: str = ""
    ghost_mood: str = "cryptic"
    last_interaction_id: Optional[str] = None
    riddle_bonus_claimed: bool = False
    game_mode: str = "descent"

    def to_public(self, ai_online: bool) -> PublicGameSession:
        expose_all = self.phase in ("resolved", "game_over")
        sorted_doors = sorted(self.doors, key=lambda d: d.position)
        return PublicGameSession(
            session_id=self.session_id,
            phase=self.phase,
            level=self.level_config.to_public(),
            player=self.player,
            doors=[d.to_public(self.initial_door_id, expose_all=expose_all) for d in sorted_doors],
            initial_door_id=self.initial_door_id,
            final_door_id=self.final_door_id,
            did_switch=self.did_switch,
            shuffle_history=self.shuffle_history,
            probabilities=self.probabilities,
            active_monster=self.active_monster,
            active_bargain=self.active_bargain,
            pickups=self.pickups,
            combat_log=self.combat_log[-10:],
            round_summary=self.round_summary,
            ghost_line=self.ghost_line,
            ghost_mood=self.ghost_mood,  # type: ignore[arg-type]
            ai_online=ai_online,
            game_mode=self.game_mode,  # type: ignore[arg-type]
        )


SESSIONS: dict[str, InternalSession] = {}
GHOST = GhostNarrator()


def _prepare_floor(session: InternalSession, level_number: int) -> None:
    cfg = get_level_config(level_number)
    doors = create_doors_for_level(cfg)
    pickups = build_level_pickups(level_number)

    bargain_tmpl: Optional[BargainTemplate] = None
    bargain_offer: Optional[BargainOffer] = None
    if cfg.has_bargain or level_number >= 5:
        pool = cfg.bargains or DEFAULT_BARGAINS
        bargain_tmpl = random.choice(pool)
        bargain_offer = BargainOffer(
            offer_id=bargain_tmpl.offer_id,
            title=bargain_tmpl.title,
            cost_label=bargain_tmpl.cost_label,
            reward_label=bargain_tmpl.reward_label,
            ghost_pitch=bargain_tmpl.ghost_pitch,
        )

    session.phase = "pick_initial"
    session.level_config = cfg
    session.doors = doors
    session.pickups = pickups
    session.initial_door_id = None
    session.final_door_id = None
    session.did_switch = None
    session.shuffle_history = []
    session.probabilities = None
    session.active_monster = None
    session.bargain_template = bargain_tmpl
    session.active_bargain = bargain_offer
    session.extra_reveal_bonus = 0
    session.combat_log = []
    session.round_summary = None
    session.riddle_bonus_claimed = False
    session.ghost_line = cfg.intro_narration
    session.ghost_mood = "ominous" if level_number >= 4 else "cryptic"


def _get_session(session_id: str) -> InternalSession:
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Game session not found.")
    return session


app = FastAPI(
    title="THE HOLLOW DOOR API",
    description="Backend probability, combat, exploration, and Gemini Ghost narrative engine.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "game": "THE HOLLOW DOOR",
        "ai_online": GHOST.is_ai_configured,
    }


@app.post("/api/session/start", response_model=PublicGameSession)
def start_session(req: StartSessionRequest) -> PublicGameSession:
    session_id = uuid.uuid4().hex[:12]
    player = create_starting_player()
    effective_level = req.start_level

    if req.mode == "explore":
        player.max_stamina = 90
        player.stamina = 90
        player.inventory.append(
            InventoryItem(
                id="explorer_lantern_charm",
                name="Sanctum Grace Charm",
                kind="relic",
                description="Explore Mode: Prevents death and boosts defence (+3 DEF, +2 LCK).",
                defence_bonus=3,
                luck_bonus=2,
            )
        )
    elif req.mode == "gauntlet":
        effective_level = max(3, req.start_level)
        for item in player.inventory:
            if item.kind == "weapon":
                item.equipped = False
        player.inventory.append(
            InventoryItem(
                id="gauntlet_silver_rapier",
                name="Moonlit Rapier",
                kind="weapon",
                description="Gauntlet steel (+7 ATK, +2 LCK).",
                attack_bonus=7,
                luck_bonus=2,
                equipped=True,
            )
        )
        player.inventory.append(
            InventoryItem(
                id="gauntlet_phial_2",
                name="Crimson Phial",
                kind="consumable",
                description="Restores 35 HP and 20 Endurance.",
                heal_amount=35,
                stamina_amount=20,
            )
        )

    cfg = get_level_config(effective_level)
    session = InternalSession(
        session_id=session_id,
        phase="pick_initial",
        level_config=cfg,
        player=player,
        doors=[],
        pickups=[],
        game_mode=req.mode,
    )
    _prepare_floor(session, effective_level)
    SESSIONS[session_id] = session
    return session.to_public(GHOST.is_ai_configured)


@app.get("/api/session/{session_id}", response_model=PublicGameSession)
def get_session_state(session_id: str) -> PublicGameSession:
    session = _get_session(session_id)
    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/pickup", response_model=PublicGameSession)
def collect_pickup(session_id: str, req: CollectPickupRequest) -> PublicGameSession:
    session = _get_session(session_id)
    if session.phase == "game_over":
        raise HTTPException(status_code=400, detail="Run has ended.")

    pickup = next((p for p in session.pickups if p.pickup_id == req.pickup_id), None)
    if not pickup:
        raise HTTPException(status_code=404, detail="Object not found.")
    if pickup.collected:
        return session.to_public(GHOST.is_ai_configured)

    pickup.collected = True
    lvl = session.level_config.level_number

    if pickup.kind == "lore":
        session.player.xp += 15
        session.player.score += 30
        notes = [
            "Stele Inscription: 'First choices hold 1/N of truth. What the Ghost spares holds the rest.'",
            "Stele Inscription: 'When doors trade places, follow the rune—never the wall.'",
            "Stele Inscription: 'Save breath before iron thresholds; fleeing a Stalker requires Stamina.'",
        ]
        session.ghost_line = notes[(lvl - 1) % len(notes)]
        check_level_up(session.player, session.combat_log)
    elif pickup.kind == "chest":
        session.player.score += 50
        if lvl == 2:
            blade = InventoryItem(
                id="threshold_sabre_L2",
                name="Threshold Sabre",
                kind="weapon",
                description="Heavy bronze-hilted sabre (+5 ATK, +1 DEF).",
                attack_bonus=5,
                defence_bonus=1,
                equipped=True,
            )
            for existing in session.player.inventory:
                if existing.kind == "weapon":
                    existing.equipped = False
            session.player.inventory.append(blade)
            session.ghost_line = "Claimed Threshold Sabre (+5 ATK, +1 DEF) from the Tarnished Reliquary!"
        elif lvl in (3, 4):
            item = InventoryItem(
                id=f"warding_buckler_L{lvl}",
                name="Ashen Buckler",
                kind="relic",
                description="Iron boss salvaged from the corridor (+3 DEF, +1 LCK).",
                defence_bonus=3,
                luck_bonus=1,
            )
            potion = InventoryItem(
                id=f"vial_L{lvl}_{uuid.uuid4().hex[:4]}",
                name="Crimson Phial",
                kind="consumable",
                description="Restores 35 HP and 20 Endurance.",
                heal_amount=35,
                stamina_amount=20,
            )
            session.player.inventory.extend([item, potion])
            session.ghost_line = "Claimed Ashen Buckler (+3 DEF, +1 LCK) and a Crimson Phial from the Reliquary!"
        else:
            potion = InventoryItem(
                id=f"vial_L{lvl}_{uuid.uuid4().hex[:4]}",
                name="Crimson Phial",
                kind="consumable",
                description="Restores 35 HP and 20 Endurance.",
                heal_amount=35,
                stamina_amount=20,
            )
            session.player.inventory.append(potion)
            session.ghost_line = "Found a Crimson Phial (+35 HP, +20 Endurance) inside the Tarnished Reliquary!"
    elif pickup.kind == "shrine":
        session.player.hp = min(session.player.max_hp, session.player.hp + 20)
        session.player.stamina = min(session.player.max_stamina, session.player.stamina + 25)
        session.player.score += 25
        session.ghost_line = "Silver embers warm your hands (+20 HP, +25 Stamina)."

    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/item/use", response_model=PublicGameSession)
def use_inventory_item(session_id: str, req: UseItemRequest) -> PublicGameSession:
    session = _get_session(session_id)
    if session.phase == "game_over":
        raise HTTPException(status_code=400, detail="Run has ended.")
    ok, msg = use_or_equip_item(session.player, req.item_id)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    session.ghost_line = msg
    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/bargain", response_model=PublicGameSession)
def decide_bargain(session_id: str, req: BargainDecisionRequest) -> PublicGameSession:
    session = _get_session(session_id)
    if not session.active_bargain or not session.bargain_template:
        raise HTTPException(status_code=400, detail="No active bargain on this floor.")
    if session.active_bargain.accepted or session.active_bargain.declined:
        raise HTTPException(status_code=400, detail="Bargain already resolved.")

    if not req.accept:
        session.active_bargain.declined = True
        session.ghost_line = "Cautious, or merely proud? Very well—face the seals unaided."
        session.ghost_mood = "amused"
        return session.to_public(GHOST.is_ai_configured)

    ok, msg, extra_reveal = apply_bargain(session.player, session.bargain_template)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)

    session.active_bargain.accepted = True
    session.ghost_line = msg
    session.ghost_mood = "merciful"

    if extra_reveal:
        if session.phase == "pick_initial":
            session.extra_reveal_bonus += 1
        elif session.phase == "decide_stay_switch" and session.initial_door_id:
            # Reveal +1 additional false door immediately if at least 2 unrevealed doors remain
            unrevealed_non_choice = [
                d
                for d in session.doors
                if d.door_id != session.initial_door_id
                and not d.is_revealed
                and d.hidden_outcome != "prize"
            ]
            remaining_unopened = [d for d in session.doors if not d.is_revealed]
            if unrevealed_non_choice and len(remaining_unopened) > 2:
                host_reveal_doors(session.doors, session.initial_door_id, 1)
                total_rev = sum(1 for d in session.doors if d.is_revealed)
                session.probabilities = compute_probabilities(len(session.doors), total_rev)

    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/door/pick", response_model=PublicGameSession)
def pick_initial_door(session_id: str, req: PickDoorRequest) -> PublicGameSession:
    session = _get_session(session_id)
    if session.phase != "pick_initial":
        raise HTTPException(status_code=400, detail="Initial door already chosen for this round.")

    target = next((d for d in session.doors if d.door_id == req.door_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Invalid door_id.")

    session.initial_door_id = target.door_id
    max_possible_reveal = len(session.doors) - 2
    effective_reveals = min(
        max_possible_reveal,
        session.level_config.reveal_count + session.extra_reveal_bonus,
    )

    revealed_ids = host_reveal_doors(session.doors, target.door_id, effective_reveals)
    revealed_titles = [
        f"{d.numeral} ({d.title})" for d in session.doors if d.door_id in revealed_ids
    ]

    if session.level_config.shuffles_doors:
        session.shuffle_history = shuffle_door_positions(
            session.doors, session.level_config.shuffle_swaps_count
        )
    else:
        session.shuffle_history = []

    session.probabilities = compute_probabilities(len(session.doors), effective_reveals)
    session.phase = "decide_stay_switch"

    shuffle_note = (
        f" Doors swapped {len(session.shuffle_history)}×—track your rune!"
        if session.shuffle_history
        else ""
    )
    session.ghost_line = (
        f"Banished {', '.join(revealed_titles)}.{shuffle_note} "
        f"Stay on {target.numeral} ({session.probabilities.stay_fraction}), or Switch ({session.probabilities.switch_fraction})?"
    )
    session.ghost_mood = "unsettling" if session.shuffle_history else "amused"

    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/door/resolve", response_model=PublicGameSession)
def resolve_final_door(session_id: str, req: ResolveDoorRequest) -> PublicGameSession:
    session = _get_session(session_id)
    if session.phase != "decide_stay_switch" or not session.initial_door_id:
        raise HTTPException(status_code=400, detail="Not ready for final door resolution.")

    chosen = next((d for d in session.doors if d.door_id == req.door_id), None)
    if not chosen:
        raise HTTPException(status_code=404, detail="Invalid door_id.")
    if chosen.is_revealed:
        raise HTTPException(status_code=400, detail="Cannot choose an already revealed empty door.")

    chosen.is_opened = True
    session.final_door_id = chosen.door_id
    session.did_switch = chosen.door_id != session.initial_door_id

    if session.did_switch:
        session.player.switches_count += 1
        decision_word = "SWITCHED"
    else:
        session.player.stays_count += 1
        decision_word = "STAYED"

    # Reward sound probabilistic play slightly even when variance strikes
    if session.probabilities and (
        (session.did_switch and session.probabilities.optimal_strategy == "switch")
        or (not session.did_switch and session.probabilities.optimal_strategy == "stay")
    ):
        session.player.score += 25

    outcome = chosen.hidden_outcome
    lvl = session.level_config.level_number

    if outcome == "prize":
        session.player.prizes_found += 1
        session.player.floors_cleared += 1
        heal = 16
        stam = 18
        xp_gain = 35 + lvl * 8
        score_gain = 150 + lvl * 35
        session.player.hp = min(session.player.max_hp, session.player.hp + heal)
        session.player.stamina = min(session.player.max_stamina, session.player.stamina + stam)
        session.player.xp += xp_gain
        session.player.score += score_gain
        check_level_up(session.player, session.combat_log)
        session.phase = "resolved"
        session.round_summary = (
            f"You {decision_word} to {chosen.numeral} · {chosen.title} and claimed the Sanctuary Key! "
            f"(+{score_gain} Score, +{xp_gain} XP, +{heal} HP)."
        )
        session.ghost_line = (
            "Silver light spills across the flagstones. Probability favored the bold—or merely postponed your reckoning."
        )
        session.ghost_mood = "merciful"

    elif outcome == "cache":
        session.player.floors_cleared += 1
        session.player.xp += 25
        session.player.score += 90
        tonic = InventoryItem(
            id=f"cache_tonic_{uuid.uuid4().hex[:4]}",
            name="Elixir of Pale Stars",
            kind="consumable",
            description="Restores 40 HP and 25 Stamina.",
            heal_amount=40,
            stamina_amount=25,
        )
        session.player.inventory.append(tonic)
        check_level_up(session.player, session.combat_log)
        session.phase = "resolved"
        session.round_summary = (
            f"You {decision_word} to {chosen.numeral} · {chosen.title}. The Relic lay elsewhere, "
            f"yet you uncovered a hidden Smuggler's Cache (Elixir of Pale Stars + 90 Score) and a side passage deeper!"
        )
        session.ghost_line = "Not the Relic you sought, yet fortune left crumbs in the dark."
        session.ghost_mood = "amused"

    elif outcome == "empty":
        session.player.floors_cleared += 1
        stam_loss = 10
        session.player.stamina = max(0, session.player.stamina - stam_loss)
        session.player.xp += 15
        session.player.score += 40
        check_level_up(session.player, session.combat_log)
        session.phase = "resolved"
        prize_door = next(d for d in session.doors if d.hidden_outcome == "prize")
        session.round_summary = (
            f"You {decision_word} to {chosen.numeral} · {chosen.title}, finding only cold ash (-{stam_loss} Stamina). "
            f"The Sanctuary Key lay behind {prize_door.numeral} · {prize_door.title}. You crawl through the narrow crawlspace onward."
        )
        session.ghost_line = (
            "Dust and echo. Even the sharpest Bayesian bleeds when variance turns its face—press onward."
        )
        session.ghost_mood = "cryptic"

    elif outcome == "trap":
        dmg = 16 + lvl * 3
        session.player.hp = max(0, session.player.hp - dmg)
        session.player.xp += 15
        if session.player.hp <= 0:
            session.phase = "game_over"
            session.round_summary = (
                f"You {decision_word} into {chosen.numeral} · {chosen.title}—iron spikes erupt from the arch (-{dmg} HP). "
                f"Your journey ends in the Hollow."
            )
            session.ghost_line = "A mathematical tragedy written in iron."
            session.ghost_mood = "ominous"
        else:
            # Blood-Snare alarm wakes a threshold beast—no free pass for picking wrong!
            templates = session.level_config.monsters or [MONSTER_STALKER]
            tmpl = random.choice(templates)
            monster = spawn_monster(tmpl, session.player)
            session.active_monster = monster
            session.phase = "combat"
            session.combat_log = [
                f"BLOOD-SNARE TRIGGERED! Iron needles gash you for -{dmg} HP—and the alarm bell wakes a {monster.name}!"
            ]
            session.ghost_line = (
                f"The snare drew blood (-{dmg} HP) and summoned {monster.name}! Fight or flee for your life!"
            )
            session.ghost_mood = "ominous"

    elif outcome == "monster":
        templates = session.level_config.monsters or [MONSTER_STALKER]
        tmpl = random.choice(templates)
        monster = spawn_monster(tmpl, session.player)
        session.active_monster = monster
        session.phase = "combat"
        session.combat_log = [
            f"You {decision_word} and unsealed {chosen.numeral} · {chosen.title}—a {monster.name} lunges from the abyss!"
        ]
        session.ghost_line = (
            f"Behind {chosen.numeral}, {monster.name} awakens! Strike true, brace your shield, or spend your breath to flee."
        )
        session.ghost_mood = "ominous"

    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/combat", response_model=PublicGameSession)
def combat_action(session_id: str, req: CombatActionRequest) -> PublicGameSession:
    session = _get_session(session_id)
    if session.phase != "combat" or not session.active_monster:
        raise HTTPException(status_code=400, detail="No active monster encounter.")

    state, turn_msgs = resolve_combat_turn(
        session.player,
        session.active_monster,
        req.action,
        item_id=req.item_id,
    )
    session.combat_log.extend(turn_msgs)

    if state == "victory":
        slain_name = session.active_monster.name
        session.active_monster = None
        session.player.floors_cleared += 1
        session.phase = "resolved"
        session.round_summary = (
            f"You vanquished the {slain_name} and carved open the descent to the next floor!"
        )
        session.ghost_line = "Impressive savagery. Even nightmares learn to fear silver and resolve."
        session.ghost_mood = "amused"
    elif state == "escaped":
        escaped_name = session.active_monster.name
        session.active_monster = None
        session.player.floors_cleared += 1
        session.phase = "resolved"
        session.round_summary = (
            f"You outmaneuvered the {escaped_name} and slipped down the spiral stair alive!"
        )
        session.ghost_line = "Cowardice? No—survival is merely probability applied to pulsebeats."
        session.ghost_mood = "cryptic"
    elif state == "defeat":
        if session.game_mode == "explore":
            session.player.hp = 55
            session.player.stamina = session.player.max_stamina
            session.active_monster = None
            session.player.floors_cleared += 1
            session.phase = "resolved"
            session.round_summary = "Sanctum Grace revived your flame! The spiral stair opens."
            session.ghost_line = "In Explore Mode, the Hollow spares your life—walk onward."
            session.ghost_mood = "merciful"
        else:
            session.phase = "game_over"
            session.round_summary = turn_msgs[-1]
            session.ghost_line = "Rest beneath the stone. Another pilgrim approaches."
            session.ghost_mood = "ominous"

    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/next-level", response_model=PublicGameSession)
def advance_to_next_level(session_id: str) -> PublicGameSession:
    session = _get_session(session_id)
    if session.phase != "resolved":
        raise HTTPException(status_code=400, detail="Current floor trial is not yet resolved.")

    next_lvl = session.level_config.level_number + 1
    # Small respite between floors
    session.player.stamina = min(session.player.max_stamina, session.player.stamina + 15)
    _prepare_floor(session, next_lvl)
    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/session/{session_id}/ghost", response_model=GhostInteractResponse)
def interact_with_ghost(session_id: str, req: GhostInteractRequest) -> GhostInteractResponse:
    session = _get_session(session_id)
    public_state = session.to_public(GHOST.is_ai_configured)

    resp, new_interaction_id = GHOST.generate(
        session_id=session.session_id,
        previous_interaction_id=session.last_interaction_id,
        mode=req.mode,
        level_number=session.level_config.level_number,
        level_name=session.level_config.name,
        phase=session.phase,
        player=session.player,
        doors=public_state.doors,
        probabilities=session.probabilities,
        active_bargain=session.active_bargain,
        shuffles_doors=session.level_config.shuffles_doors,
        player_prompt=req.player_prompt,
    )
    session.last_interaction_id = new_interaction_id
    session.ghost_line = resp.dialogue
    session.ghost_mood = resp.mood
    return resp


@app.post("/api/session/{session_id}/riddle-reward", response_model=PublicGameSession)
def claim_riddle_reward(
    session_id: str,
    req: Optional[RiddleOutcomeRequest] = Body(default=None),
) -> PublicGameSession:
    session = _get_session(session_id)
    if session.riddle_bonus_claimed:
        return session.to_public(GHOST.is_ai_configured)

    session.riddle_bonus_claimed = True
    is_correct = True if req is None else req.correct

    if is_correct:
        session.player.stamina = min(session.player.max_stamina, session.player.stamina + 16)
        session.player.xp += 20
        session.player.score += 65
        check_level_up(session.player, session.combat_log)

        # Grant real Omen Sight: mark one unopened non-prize door so the riddle pays off directly in gameplay!
        false_unopened = [
            d
            for d in session.doors
            if d.hidden_outcome != "prize"
            and not d.is_revealed
            and not d.is_opened
            and not d.revealed_hint
        ]
        omen_note = ""
        if false_unopened:
            marked = random.choice(false_unopened)
            marked.revealed_hint = "Omen: Beast / Snare Within"
            omen_note = f" I have etched a Blood Omen upon {marked.numeral} ({marked.title})—no Key sleeps there!"

        session.ghost_line = (
            f"Answered true! (+16 Endurance, +65 Score).{omen_note}"
        )
        session.ghost_mood = "merciful"
    else:
        if session.game_mode == "explore":
            session.ghost_line = "Not quite—check the proof in the panel! (No HP penalty in Explore Mode)."
            session.ghost_mood = "merciful"
        else:
            hp_toll = min(max(0, session.player.hp - 1), 10)
            stam_toll = min(session.player.stamina, 8)
            session.player.hp -= hp_toll
            session.player.stamina -= stam_toll
            session.ghost_line = (
                f"Wrong answer! Blood-tithe exacted (-{hp_toll} HP, -{stam_toll} Endurance)."
            )
            session.ghost_mood = "ominous"

    return session.to_public(GHOST.is_ai_configured)


@app.post("/api/simulate", response_model=SimulationResponse)
def simulate_probabilities(req: SimulationRequest) -> SimulationResponse:
    if req.reveal_count > req.num_doors - 2:
        raise HTTPException(
            status_code=400,
            detail="reveal_count must be at most num_doors - 2.",
        )
    return run_monty_hall_simulation(
        num_doors=req.num_doors,
        reveal_count=req.reveal_count,
        trials=req.trials,
    )


# Serve built React frontend in single-container production deployments (Cloud Run)
DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
if DIST_DIR.exists():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        candidate = DIST_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(DIST_DIR / "index.html"))
