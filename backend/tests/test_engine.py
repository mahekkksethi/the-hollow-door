from __future__ import annotations

import random
from fastapi.testclient import TestClient

from backend.levels import get_level_config
from backend.main import app
from backend.probability import (
    compute_probabilities,
    create_doors_for_level,
    host_reveal_doors,
    run_monty_hall_simulation,
    shuffle_door_positions,
)

client = TestClient(app)


def test_classic_three_door_probabilities():
    prob = compute_probabilities(num_doors=3, revealed_count=1)
    assert prob.stay_fraction == "1/3"
    assert prob.switch_fraction == "2/3"
    assert abs(prob.stay_probability - 1 / 3) < 1e-5
    assert abs(prob.switch_each_probability - 2 / 3) < 1e-5
    assert prob.optimal_strategy == "switch"


def test_generalized_multi_door_probabilities():
    prob4 = compute_probabilities(num_doors=4, revealed_count=1)
    assert prob4.stay_fraction == "1/4"
    assert prob4.switch_fraction == "3/8"

    prob5_2 = compute_probabilities(num_doors=5, revealed_count=2)
    assert prob5_2.stay_fraction == "1/5"
    assert prob5_2.switch_fraction == "2/5"


def test_host_never_reveals_prize_or_player_choice():
    rng = random.Random(42)
    cfg = get_level_config(1)
    for _ in range(300):
        doors = create_doors_for_level(cfg, rng=rng)
        picked = rng.choice(doors)
        revealed_ids = host_reveal_doors(doors, picked.door_id, cfg.reveal_count, rng=rng)
        assert len(revealed_ids) == 1
        assert picked.door_id not in revealed_ids
        for d in doors:
            if d.door_id in revealed_ids:
                assert d.hidden_outcome != "prize"
                assert d.is_revealed is True


def test_moving_doors_preserve_identity_and_outcomes():
    rng = random.Random(99)
    cfg = get_level_config(3)
    doors = create_doors_for_level(cfg, rng=rng)
    before_outcomes = {d.door_id: d.hidden_outcome for d in doors}
    prize_id = next(d.door_id for d in doors if d.hidden_outcome == "prize")

    host_reveal_doors(doors, doors[0].door_id, 1, rng=rng)
    swaps = shuffle_door_positions(doors, swaps_count=5, rng=rng)

    assert len(swaps) == 5
    assert sorted(d.position for d in doors) == [0, 1, 2]
    assert {d.door_id: d.hidden_outcome for d in doors} == before_outcomes
    assert next(d.door_id for d in doors if d.hidden_outcome == "prize") == prize_id


def test_monte_carlo_matches_theory():
    sim = run_monty_hall_simulation(num_doors=3, reveal_count=1, trials=6000, seed=1234)
    assert abs(sim.stay_win_rate - 1 / 3) < 0.03
    assert abs(sim.switch_win_rate - 2 / 3) < 0.03


def test_full_api_game_round_and_ghost_fallback():
    res = client.post("/api/session/start", json={"start_level": 1})
    assert res.status_code == 200
    state = res.json()
    sid = state["session_id"]
    assert len(state["doors"]) == 3
    # Unopened doors must never expose hidden outcomes
    assert all(d["outcome"] is None for d in state["doors"])

    # Pick initial door
    pick_res = client.post(f"/api/session/{sid}/door/pick", json={"door_id": "door_1"})
    assert pick_res.status_code == 200
    picked_state = pick_res.json()
    assert picked_state["phase"] == "decide_stay_switch"
    revealed = [d for d in picked_state["doors"] if d["is_revealed"]]
    assert len(revealed) == 1
    assert revealed[0]["door_id"] != "door_1"

    # Ask Ghost whisper & riddle (works without API key)
    ghost_res = client.post(f"/api/session/{sid}/ghost", json={"mode": "whisper"})
    assert ghost_res.status_code == 200
    assert len(ghost_res.json()["dialogue"]) > 10

    riddle_res = client.post(f"/api/session/{sid}/ghost", json={"mode": "riddle"})
    assert riddle_res.status_code == 200
    assert len(riddle_res.json()["riddle_options"]) == 3

    # Switch to remaining unrevealed door
    switch_target = next(
        d["door_id"]
        for d in picked_state["doors"]
        if d["door_id"] != "door_1" and not d["is_revealed"]
    )
    resolve_res = client.post(
        f"/api/session/{sid}/door/resolve", json={"door_id": switch_target}
    )
    assert resolve_res.status_code == 200
    final_state = resolve_res.json()
    assert final_state["did_switch"] is True
    assert final_state["phase"] in ("resolved", "combat")

    # If the 1/3 variance landed on a Hollow Stalker behind the door, fight through combat!
    while final_state["phase"] == "combat":
        c_res = client.post(f"/api/session/{sid}/combat", json={"action": "attack"})
        assert c_res.status_code == 200
        final_state = c_res.json()

    assert final_state["phase"] == "resolved"

    # Advance to Level 2
    next_res = client.post(f"/api/session/{sid}/next-level")
    assert next_res.status_code == 200
    assert next_res.json()["level"]["level_number"] == 2
    assert len(next_res.json()["doors"]) == 4


def test_combat_and_bargain_endpoints():
    # Start on Level 5 (has bargain and monsters)
    res = client.post("/api/session/start", json={"start_level": 5})
    assert res.status_code == 200
    sid = res.json()["session_id"]
    assert res.json()["active_bargain"] is not None

    bargain_res = client.post(f"/api/session/{sid}/bargain", json={"accept": True})
    assert bargain_res.status_code == 200
    assert bargain_res.json()["active_bargain"]["accepted"] is True


def test_pickups_inventory_and_endless_scaling():
    res = client.post("/api/session/start", json={"start_level": 3})
    assert res.status_code == 200
    data = res.json()
    sid = data["session_id"]
    assert len(data["pickups"]) == 3

    for p in data["pickups"]:
        pr = client.post(f"/api/session/{sid}/pickup", json={"pickup_id": p["pickup_id"]})
        assert pr.status_code == 200
        assert any(
            x["pickup_id"] == p["pickup_id"] and x["collected"]
            for x in pr.json()["pickups"]
        )

    # Test Riddle Omen Sight & wrong-answer penalty
    res_omen = client.post("/api/session/start", json={"start_level": 2})
    sid_omen = res_omen.json()["session_id"]
    omen_state = client.post(
        f"/api/session/{sid_omen}/riddle-reward", json={"correct": True}
    ).json()
    assert any(d["revealed_hint"] is not None for d in omen_state["doors"])

    res_pen = client.post("/api/session/start", json={"start_level": 2})
    sid_pen = res_pen.json()["session_id"]
    hp_before = res_pen.json()["player"]["hp"]
    pen_state = client.post(
        f"/api/session/{sid_pen}/riddle-reward", json={"correct": False}
    ).json()
    assert pen_state["player"]["hp"] < hp_before

    # Test Level 7 endless scaling
    res7 = client.post("/api/session/start", json={"start_level": 7})
    assert res7.status_code == 200
    d7 = res7.json()
    assert d7["level"]["num_doors"] >= 5
    assert d7["level"]["shuffles_doors"] is True


def test_combat_resolution_mechanics():
    from backend.combat import create_starting_player, resolve_combat_turn, spawn_monster
    from backend.levels import MONSTER_STALKER

    player = create_starting_player()
    monster = spawn_monster(MONSTER_STALKER, player)
    rng = random.Random(7)

    # Defend restores stamina and keeps fight ongoing
    state, msgs = resolve_combat_turn(player, monster, "defend", rng=rng)
    assert state == "ongoing"
    assert len(msgs) >= 2

    # Attack repeatedly until victory
    player.attack = 80
    state2, _ = resolve_combat_turn(player, monster, "attack", rng=rng)
    assert state2 == "victory"
    assert monster.hp == 0


def test_spa_root_served_when_built():
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert "THE HOLLOW DOOR" in root_res.text

