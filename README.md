# THE HOLLOW DOOR

> *“Behind one seal sleeps the Sanctuary Key. Behind the others wait ash, iron teeth, and a Ghost who counts your hesitations.”*

**THE HOLLOW DOOR** is an original browser-based dark-fantasy psychological adventure and Bayesian probability survival game built with **Phaser 3**, **React + TypeScript + Tailwind CSS + Framer Motion**, **FastAPI + Pydantic**, and the **Google GenAI SDK (Gemini)**.

---

## Core Features

1. **Walkable Top-Down Exploration (Phaser 3)**
   - Navigate obsidian corridors (`WASD` / Arrow keys), inspect runic doors, collect provisions from tarnished reliquaries, read lore steles, warm your hands at silver braziers, and commune with **The Ghost** (`E` to interact, `ESC` to pause).
2. **Backend-Authoritative Generalized Monty Hall Engine**
   - Exact Bayesian calculation & Monte Carlo verification (`POST /api/simulate`).
   - Supports classical 3-door Monty Hall (`1/3` Stay vs `2/3` Switch), multi-door generalizations (`N` doors, `k` informed host reveals), and **Moving Doors** where doors physically permute screen slots while preserving hidden identities.
   - Zero client-side outcome leaks; Gemini never controls prize placement, probabilities, or combat outcomes.
3. **Persistent RPG Stats, Inventory & Turn-Based Monster Combat**
   - Persistent `HP`, `Stamina`, `Attack`, `Defence`, `Luck`, `XP`, `Score`, weapons, relics, and healing draughts.
   - Encounter abyssal guardians (`Hollow Stalker`, `Weeping Sentinel`, `Choir of Teeth`, `Abyssal Warden`) with tactical **Attack**, **Defend**, **Run** (stamina/luck/agility escape odds), and combat consumables.
4. **The Ghost — Gemini Narrative Intelligence + Offline Lore Engine**
   - Powered server-side via `google-genai` (`gemini-3.5-flash-lite` default) with structured JSON outputs validated by Pydantic and session-scoped `previous_interaction_id` memory.
   - Three communion modes: **Whisper**, **Riddle**, and **Bargain** (blood/stamina/luck pacts for mechanical boons).
   - **100% playable without an API key** via deterministic atmospheric fallbacks.

---

## Quickstart (Local Development)

### 1. Clone & Configure Environment
```bash
git clone https://github.com/mahekkksethi/the-hollow-door.git
cd the-hollow-door
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env (game works without it!)
```

### 2. Backend Setup (Python 3.11+ / FastAPI)
```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\uvicorn backend.main:app --reload --port 8000
```

### 3. Frontend Setup (React + Vite + Phaser 3)
```powershell
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 4. Run Automated Tests
```powershell
.\.venv\Scripts\pytest backend/tests -v
```
