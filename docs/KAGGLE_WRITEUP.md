# THE HOLLOW DOOR — Kaggle Hackathon Writeup

## 1. Vision: Turning Conditional Probability into Psychological Survival

Most interactive demonstrations of the **Monty Hall Problem** treat probability like a sterile spreadsheet: click three boxes, read a percentage, repeat. **THE HOLLOW DOOR** asks a far more visceral question:

> *Can you still trust Bayes' Theorem when the stone doors physically grind and swap places in the dark, starving beasts pace behind every false arch, and an ancient Ghost remembers every time pride made you stay?*

**THE HOLLOW DOOR** is an original browser-based 2D dark-fantasy psychological horror and probability survival game built from scratch with **Phaser 3**, **React + TypeScript**, **FastAPI + Pydantic**, **Google Gemini (`google-genai` SDK)**, and **Google Cloud Run**. Every visual asset, multi-frame sprite, subterranean lightmap, architectural door, and Web Audio sound effect is procedurally crafted in code with zero proprietary third-party art.

---

## 2. Core Gameplay & Real Survival Stakes

Players awaken as a **Lantern-Bearer** inside **The Hollow**—a full-bleed underground stone chamber rendered in deep obsidian, weathered basalt, tarnished bronze, aged gold, and dried crimson.

### A. Atmospheric 2D Exploration (`Phaser 3`)
- **Living Subterranean Architecture**: Players walk freely (`WASD` / Arrows) across irregular cracked flagstones past fluted columns, broken classical statues, hanging iron chains, tallow candle clusters, and drifting fog ribbons.
- **Reactive Oil-Lantern Lightmap**: A real-time canvas darkness veil shrouds the chamber while the pilgrim's swinging oil lantern carves a warm, flickering pool of light that leads and lags organically with movement.
- **Meaningful Scavenging**: Before testing the doors, players inspect **Inscribed Steles**, crack open **Tarnished Reliquaries** to claim weapons (*Threshold Sabre*, *Ashen Buckler*, *Crimson Phials*), and warm their hands at **Silver Ash Braziers**.

### B. Escalating Generalized Monty Hall Trials
Every chamber seals a single **Sanctuary Key** alongside lethal hazards (`Hollow Stalkers`, `Weeping Sentinels`, `Choirs of Teeth`, and `Iron Blood-Snares`):
- **Depth I — The Beginning (`3 Doors, 1 Reveal`)**: Classical Monty Hall (`1/3` Stay vs `2/3` Switch) with real stakes from the very first round—false doors unleash a live **Hollow Stalker** ambush.
- **Depth II — Four Arches of Iron (`4 Doors, 1 Reveal`)**: Posterior probability concentrates to `3/8` (`37.5%`) per rival arch vs `1/4` (`25.0%`) for holding, while unlocking **Blood Bargains** and **Blood-Snare** traps.
- **Depth III — The Moving Doors (`Permutation Tracking`)**: After the Ghost banishes a false door, the stone monoliths physically swap recesses across the wall in billowing dust. Because probability belongs to a door's **immutable carved sigil** (`🜂, 🜄, 🜁`) rather than its floor slot, players must track moving identities or spend lantern focus to unveil runes.
- **Depths IV–VI+ — Endless Deep Hollow**: Scales to `5–6` shuffling monoliths, multi-door reveals (`k = 2`), and lethal wardens.
- **Treatise of the Astrolabe (`POST /api/simulate`)**: An in-game Monte Carlo lab runs `6,000+` live server trials for any `(N, k)` configuration so players and judges can empirically verify exact Bayesian win rates (`1/N` vs `(N - 1) / [N · (N - 1 - k)]`).

### C. Telegraphed Turn-Based Combat
Choosing poorly—or getting caught by the `1/3` tail of variance—launches a tactical boss-style duel:
- **Enemy Intent Telegraphing**: Monsters telegraph upcoming maneuvers such as **`LETHAL CLEAVE CHARGING`** (`1.65×` crushing damage) or **`ABYSSAL HOWL`** (Endurance drain).
- **Iron Parry & Riposte**: Timing **Iron Ward (`Defend`)** against a Lethal Cleave deflects the blow to chip damage, recovers `+18 Endurance`, and triggers a counter-riposte that cracks monster armour (`-2 DEF`), turning `Strike`, `Iron Ward`, `Satchel Phials`, and stamina-based `Flee` odds into tense survival choices.

---

## 3. Vivid Use of Google Products & AI Architecture

**THE HOLLOW DOOR** is deeply built around Google's modern AI and serverless stack:

1. **Official Google GenAI SDK (`google-genai >= 3.8`) & Gemini Models (`gemini-3.5-flash-lite` / `gemini-4-hydrogen`)**
   - Powers **The Ghost of the Threshold** strictly on the server side (`backend/ghost.py`), keeping API keys completely out of the browser bundle.
   - Uses the **Stateful Gemini Interactions API** (`client.interactions.create` chained via `previous_interaction_id`) so the Ghost remembers the pilgrim's Stay/Switch tendencies, wounds, slain beasts, and past bargains across floors, with automatic fallback to unary `client.models.generate_content`.

2. **Structured JSON Outputs & Zero-Hallucination Separation**
   - Every Gemini call enforces `GhostStructuredOutput.model_json_schema()` (`application/json`) and validates responses through **Pydantic v2**.
   - **Strict Mechanical Isolation**: Hidden door assignments are owned 100% by Python (`backend/probability.py`) and are **never passed into Gemini prompts**. Gemini cannot leak, alter, or hallucinate prize locations, odds, or combat numbers.
   - **Three High-Stakes Communion Modes**:
     - **Whisper**: Freeform dialogue and psychological reads reacting to your weapons, scars, and Stay/Switch ratio.
     - **Riddle (Blood Omen Sight)**: Verified chamber riddles with step-by-step mathematical proofs; answering true marks one unopened false door with a **Blood Omen Warning**, while answering false exacts a `-10 HP` blood-tithe.
     - **Bargain**: Tempting narrative framing around server-enforced pacts (e.g., bleeding `18 HP` to force `+1 Extra Revealed Door`, jumping 5-door switch odds from `26.7%` to `40.0%`).

3. **Google Cloud Run, Cloud Build & Artifact Registry**
   - Packaged via a multi-stage `Dockerfile` (Node 22 Vite builder → slim Python 3.12 Uvicorn runtime) into a single stateless container listening on `0.0.0.0:$PORT`.
   - Configured with `--min-instances 0` scale-to-zero economics so idle hosting costs nothing, while remaining 100% playable even after temporary event credits expire thanks to the deterministic **Sanctum Chronicle** fallback engine.

4. **Google Antigravity, Nano Banana & Google Fonts**
   - Architected, tested (`pytest` suite covering Bayesian fractions, 300-trial host-reveal invariants, permutation preservation, Monte Carlo convergence, Omen Sight, and combat), and visually crafted inside **Google Antigravity**, with original boss paintings (*Hollow Stalker*, *Weeping Sentinel*, *Choir of Teeth*, *Abyssal Warden*) and cathedral key art created via **Google Nano Banana (Gemini Image Generation)** alongside **Google Fonts** (`Cinzel Decorative`, `Cormorant Garamond`, `JetBrains Mono`).

---

## 4. Summary of Engineering Verification

- **Mathematical Exactness**: Automated unit and Monte Carlo tests verify that informed reveals never expose the player's pick or the Sanctuary Key, permutations preserve door identity, and empirical win rates converge tightly to `1/N` and `(N - 1) / [N · (N - 1 - k)]`.
- **Resilience & Portability**: Graceful timeouts (`6.5s`), per-session rate guards, zero client secret exposure, and full offline playability ensure every judge and player experiences a responsive, atmospheric journey into **The Hollow**.
