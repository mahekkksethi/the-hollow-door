from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
import random
from typing import Optional

from backend.levels import DOOR_CATALOG, LevelConfig
from backend.models import (
    DoorOutcomeType,
    ProbabilityBreakdown,
    PublicDoorState,
    ShuffleSwap,
    SimulationResponse,
)


@dataclass
class InternalDoor:
    door_id: str
    numeral: str
    title: str
    sigil: str
    position: int
    hidden_outcome: DoorOutcomeType
    is_revealed: bool = False
    is_opened: bool = False
    revealed_hint: Optional[str] = None

    def to_public(self, initial_door_id: Optional[str], expose_all: bool = False) -> PublicDoorState:
        visible_outcome: Optional[DoorOutcomeType] = None
        if expose_all or self.is_opened:
            visible_outcome = self.hidden_outcome
        elif self.is_revealed:
            # Host reveals confirm the door does NOT contain the Sanctuary Relic ("prize").
            visible_outcome = "empty"

        return PublicDoorState(
            door_id=self.door_id,
            numeral=self.numeral,
            title=self.title,
            sigil=self.sigil,
            position=self.position,
            is_player_choice=(self.door_id == initial_door_id),
            is_revealed=self.is_revealed,
            is_opened=self.is_opened,
            revealed_hint=self.revealed_hint,
            outcome=visible_outcome,
        )


def create_doors_for_level(
    config: LevelConfig, rng: Optional[random.Random] = None
) -> list[InternalDoor]:
    """Place 1 prize and (N-1) non-prize outcomes uniformly at random across N doors."""
    r = rng or random.Random()
    if config.num_doors < 3:
        raise ValueError("Monty Hall levels require at least 3 doors.")
    if config.reveal_count < 1 or config.reveal_count > config.num_doors - 2:
        raise ValueError("reveal_count must be between 1 and num_doors - 2.")

    outcomes: list[DoorOutcomeType] = ["prize"]
    pool = list(config.non_prize_pool)
    while len(pool) < config.num_doors - 1:
        pool.append("empty")
    outcomes.extend(pool[: config.num_doors - 1])
    r.shuffle(outcomes)

    doors: list[InternalDoor] = []
    for idx in range(config.num_doors):
        numeral, title, sigil = DOOR_CATALOG[idx % len(DOOR_CATALOG)]
        doors.append(
            InternalDoor(
                door_id=f"door_{idx + 1}",
                numeral=numeral,
                title=title,
                sigil=sigil,
                position=idx,
                hidden_outcome=outcomes[idx],
            )
        )
    return doors


def host_reveal_doors(
    doors: list[InternalDoor],
    initial_door_id: str,
    reveal_count: int,
    rng: Optional[random.Random] = None,
) -> list[str]:
    """
    Informed Monty Hall Host Policy:
    - Never reveals the player's initially selected door.
    - Never reveals the Sanctuary Relic ('prize') door.
    - Uniformly selects `reveal_count` doors among all eligible unchosen non-prize doors
      and banishes them into revealed void, preserving exact Bayesian symmetry.
    """
    r = rng or random.Random()
    door_ids = {d.door_id for d in doors}
    if initial_door_id not in door_ids:
        raise ValueError(f"Unknown door_id: {initial_door_id}")

    eligible = [
        d
        for d in doors
        if d.door_id != initial_door_id
        and d.hidden_outcome != "prize"
        and not d.is_revealed
        and not d.is_opened
    ]
    if len(eligible) < reveal_count:
        raise ValueError(
            f"Cannot reveal {reveal_count} doors; only {len(eligible)} eligible non-prize doors."
        )

    chosen_to_reveal = r.sample(eligible, reveal_count)
    revealed_ids: list[str] = []
    for d in chosen_to_reveal:
        d.is_revealed = True
        d.revealed_hint = "No Relic — Void Exposed"
        revealed_ids.append(d.door_id)
    return revealed_ids


def shuffle_door_positions(
    doors: list[InternalDoor],
    swaps_count: int,
    rng: Optional[random.Random] = None,
) -> list[ShuffleSwap]:
    """
    Permute physical door positions via explicit pairwise swaps while keeping `door_id`,
    `hidden_outcome`, and `is_revealed` bound to each door identity.
    """
    r = rng or random.Random()
    if swaps_count <= 0 or len(doors) < 2:
        return []

    pos_to_door: dict[int, InternalDoor] = {d.position: d for d in doors}
    positions = sorted(pos_to_door.keys())
    history: list[ShuffleSwap] = []

    last_pair: Optional[tuple[int, int]] = None
    for step_idx in range(1, swaps_count + 1):
        candidates = [
            (a, b)
            for i, a in enumerate(positions)
            for b in positions[i + 1 :]
            if (a, b) != last_pair
        ]
        if not candidates:
            candidates = [(positions[0], positions[1])]
        pos_a, pos_b = r.choice(candidates)
        last_pair = (pos_a, pos_b)

        door_a = pos_to_door[pos_a]
        door_b = pos_to_door[pos_b]
        door_a.position, door_b.position = pos_b, pos_a
        pos_to_door[pos_a] = door_b
        pos_to_door[pos_b] = door_a

        history.append(
            ShuffleSwap(
                step=step_idx,
                pos_a=pos_a,
                pos_b=pos_b,
                door_a_id=door_a.door_id,
                door_b_id=door_b.door_id,
            )
        )

    return history


def compute_probabilities(num_doors: int, revealed_count: int) -> ProbabilityBreakdown:
    """
    Exact Bayesian posterior for Generalized Monty Hall with informed host:
    - P(prize | stay) = 1 / N
    - P(prize | switch to a single unopened unchosen door) = (N - 1) / (N * (N - 1 - k))
    """
    if num_doors < 3:
        raise ValueError("num_doors must be >= 3")
    if revealed_count < 0 or revealed_count > num_doors - 2:
        raise ValueError("revealed_count must satisfy 0 <= k <= N - 2")

    stay_frac = Fraction(1, num_doors)
    switch_candidates = num_doors - 1 - revealed_count
    switch_frac = Fraction(num_doors - 1, num_doors * switch_candidates)

    stay_float = round(float(stay_frac), 6)
    switch_float = round(float(switch_frac), 6)

    if switch_frac > stay_frac:
        optimal = "switch"
    elif switch_frac < stay_frac:
        optimal = "stay"
    else:
        optimal = "equal"

    advantage = round(float(switch_frac / stay_frac), 2)
    explanation = (
        f"Your initial door locked in a {stay_frac.numerator}/{stay_frac.denominator} "
        f"({stay_float * 100:.1f}%) chance. The other {num_doors - 1} doors held "
        f"{num_doors - 1}/{num_doors} ({(1 - stay_float) * 100:.1f}%) combined. "
        f"After the Ghost knowingly unveiled {revealed_count} false threshold"
        f"{'s' if revealed_count != 1 else ''}, that {num_doors - 1}/{num_doors} mass concentrated "
        f"into {switch_candidates} remaining door{'s' if switch_candidates != 1 else ''} — "
        f"giving each switch option {switch_frac.numerator}/{switch_frac.denominator} "
        f"({switch_float * 100:.1f}%, {advantage}x Stay)."
    )

    return ProbabilityBreakdown(
        total_doors=num_doors,
        revealed_count=revealed_count,
        remaining_unopened=num_doors - revealed_count,
        stay_probability=stay_float,
        switch_each_probability=switch_float,
        stay_fraction=f"{stay_frac.numerator}/{stay_frac.denominator}",
        switch_fraction=f"{switch_frac.numerator}/{switch_frac.denominator}",
        optimal_strategy=optimal,
        explanation=explanation,
    )


def run_monty_hall_simulation(
    num_doors: int = 3,
    reveal_count: int = 1,
    trials: int = 5000,
    seed: Optional[int] = None,
) -> SimulationResponse:
    """Monte Carlo verification of Stay vs Switch win rates using the engine's own functions."""
    rng = random.Random(seed)
    dummy_config = LevelConfig(
        level_number=1,
        name="Simulation",
        subtitle="Monte Carlo",
        num_doors=num_doors,
        reveal_count=reveal_count,
        non_prize_pool=["empty"] * (num_doors - 1),
    )

    stay_wins = 0
    switch_wins = 0

    for _ in range(trials):
        doors = create_doors_for_level(dummy_config, rng=rng)
        initial = rng.choice(doors)
        host_reveal_doors(doors, initial.door_id, reveal_count, rng=rng)

        if initial.hidden_outcome == "prize":
            stay_wins += 1

        switch_options = [
            d for d in doors if d.door_id != initial.door_id and not d.is_revealed
        ]
        switched = rng.choice(switch_options)
        if switched.hidden_outcome == "prize":
            switch_wins += 1

    theory = compute_probabilities(num_doors, reveal_count)
    return SimulationResponse(
        num_doors=num_doors,
        reveal_count=reveal_count,
        trials=trials,
        stay_win_rate=round(stay_wins / trials, 4),
        switch_win_rate=round(switch_wins / trials, 4),
        theoretical_stay=theory.stay_probability,
        theoretical_switch=theory.switch_each_probability,
    )
