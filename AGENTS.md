# AGENTS.md — Developer & AI Agent Guidelines for THE HOLLOW DOOR

## Overview
**THE HOLLOW DOOR** is a browser-based dark-fantasy psychological adventure and probability survival game combining:
- Top-down 2D walkable exploration in **Phaser 3**
- Generalised **Monty Hall Bayesian probability** encounters (3+ doors, multi-reveal, permutation door shuffling)
- Turn-based **Monster Combat** (`ATTACK`, `DEFEND`, `RUN`) with persistent stats and inventory
- **The Ghost** — an AI-driven narrative entity powered by **Gemini** (`google-genai` SDK) offering `WHISPER`, `RIDDLE`, and `BARGAIN` interactions

## Non-Negotiable Architecture Rules
1. **Strict Separation of Mechanics and AI**:
   - The FastAPI backend (`backend/probability.py`, `backend/combat.py`, `backend/levels.py`) owns **100% of game state**: prize placement, door identities, host reveals, door permutation shuffling, stay/switch resolution, combat damage, escape probabilities, and stat mutations.
   - Gemini (`backend/ghost.py`) is strictly narrative. It **must never** place prizes, alter door identities, override probabilities, decide combat numbers, or mutate player stats directly.
   - Every Gemini response uses structured JSON output validated by Pydantic, with short timeouts and deterministic offline fallbacks so the game works seamlessly without `GEMINI_API_KEY`.
2. **Security & Secrets**:
   - Never commit `.env`, API keys, or credentials.
   - Keep `GEMINI_API_KEY` server-side only; never expose keys to the browser bundle.
3. **Config-Driven Levels**:
   - Add or tune levels in `backend/levels.py` rather than hardcoding level branches in UI or probability resolvers.

## Commands
- **Install Python deps**: `.venv\Scripts\python.exe -m pip install -r requirements.txt`
- **Run backend**: `.venv\Scripts\uvicorn.exe backend.main:app --reload --port 8000`
- **Install frontend deps**: `npm install`
- **Run frontend dev server**: `npm run dev` (proxies `/api` to `http://127.0.0.1:8000`)
- **Run backend tests**: `.venv\Scripts\pytest.exe backend/tests -v`
- **Production build**: `npm run build` (served statically by FastAPI from `dist/`)
