# THE HOLLOW DOOR — Kaggle Hackathon Writeup

## 1. Overview & Inspiration
**THE HOLLOW DOOR** is an original browser-based psychological dark-fantasy adventure and Bayesian survival game. Inspired by accessible anomaly-survival games yet built completely from scratch with original code, procedural visuals, synthesized audio, and formal probability mechanics, it asks a haunting question:

> *Can you still trust Bayes' Theorem when the doors move in the dark, monsters breathe behind false seals, and an ancient Ghost remembers every time you hesitated?*

Players awaken as a Lantern-Bearer inside **The Hollow**—a shifting gothic sanctuary of obsidian corridors, flickering sconces, inscribed steles, and towering runic doors. Rather than presenting probability as a textbook chart or a chatbot window, **THE HOLLOW DOOR** embeds the classical and generalized **Monty Hall Problem** directly inside walkable 2D exploration, tactical RPG resource management, and AI-driven psychological theatre.

---

## 2. Core Gameplay Loop

1. **Top-Down Exploration (Phaser 3)**
   - Walk corridors freely using `WASD` or Arrow keys with real-time Arcade collision physics, dynamic lantern lighting, and procedural Web Audio footsteps.
   - Discover environmental steles, open tarnished reliquaries for potions and relics, warm your hands at silver braziers, and approach runic doors or **The Ghost** (`E` to interact).

2. **Generalized Monty Hall Trials (Backend-Authoritative)**
   - **Depth 1 — The Beginning**: 3 stationary doors, 1 Sanctuary Key, 1 informed host reveal (`1/3` Stay vs `2/3` Switch).
   - **Depth 2 — More Than Three**: 4 doors with generalized posterior concentration (`1/4` Stay vs `3/8` per Switch door) and hidden caches.
   - **Depth 3 — The Moving Doors**: Doors physically permute screen positions via explicit pairwise swaps after the reveal. Probability remains bound to each door's **immutable runic identity**, challenging spatial working memory alongside probabilistic reasoning.
   - **Depth 4 — The First Encounter**: False doors can unleash abyssal guardians (`Hollow Stalker`, `Weeping Sentinel`), launching turn-based combat (`Attack`, `Defend`, `Run`, and poultices) where stamina and defence determine survival.
   - **Depth 5 & Endless Deep Hollow**: 5–6 shuffling doors, multi-door reveals (`k = 2`), stronger monsters (`Choir of Teeth`, `Abyssal Warden`), traps, and **Altar Bargains** where players sacrifice HP, Stamina, or Luck for extra reveals or silver weapons.

3. **Live Monte Carlo Codex**
   - Built-in simulator (`POST /api/simulate`) runs thousands of server-side trials for any `(N, k)` door configuration so players can empirically verify theoretical win rates.

---

## 3. Gemini Integration — Narrative Intelligence Without Mechanical Hallucination

A central architectural principle of **THE HOLLOW DOOR** is **strict separation between deterministic game mechanics and generative AI**:

- **FastAPI + Pydantic Engine (`backend/probability.py`, `backend/combat.py`)** exclusively controls hidden outcome placement, informed host reveals, door permutation histories, combat math, and inventory mutations. Unopened door outcomes are never sent to the browser—and are **never even passed into Gemini's prompt**, making prompt-injection leaks impossible by design.
- **The Ghost (`backend/ghost.py`)** uses the official **Google GenAI SDK (`google-genai`)** Interactions API with `gemini-3.5-flash-lite`, session-scoped `previous_interaction_id` continuity, and strict JSON Schema `response_format` validated by Pydantic across three modes:
  - **Whisper**: Psychological commentary reacting to the player's Stay/Switch habits, vitals, and moving doors.
  - **Riddle**: Contextual probability and logic riddles that reward Stamina and Score when solved.
  - **Bargain**: Velvet-menace pitches around backend-enforced blood and stamina pacts.
- **100% Playable Offline Fallback**: Short API timeouts, per-session rate limiting, and a built-in deterministic Hollow Lore Engine guarantee uninterrupted gameplay even without `GEMINI_API_KEY`.

---

## 4. Technology Stack & Deployment Architecture

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Phaser 3, Web Audio API synthesizer.
- **Backend**: Python 3.12, FastAPI, Pydantic v2, `google-genai` SDK, `pytest` unit & integration test suite.
- **Cloud-Ready Portability**: Multi-stage `Dockerfile` packages the compiled SPA and FastAPI API into a single stateless container ready for scale-to-zero deployment on **Google Cloud Run**.
