<div align="center">

# 🗝️ THE HOLLOW DOOR

### *A Subterranean Dark-Fantasy Psychological Horror & Bayesian Probability Survival Game*

[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-google--genai%20SDK-d4af6a?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Google Cloud Run](https://img.shields.io/badge/Google%20Cloud%20Run-Serverless%20Container-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)](https://cloud.google.com/run)
[![Built in Antigravity](https://img.shields.io/badge/Built%20With-Google%20Antigravity-b8935e?style=for-the-badge&logo=google&logoColor=white)](https://idx.dev/)
[![Phaser 3](https://img.shields.io/badge/Engine-Phaser%203%20WebGL-785c3a?style=for-the-badge)](https://phaser.io/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20Pydantic-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)

> *“Three iron-bound arches stand in the dark: one cradles the Sanctuary Key, and behind the others, starving Hollow Stalkers pace behind the oak. What I choose NOT to open is the loudest truth you will ever hear.”*

**[Repository](https://github.com/mahekkksethi/the-hollow-door) · [Kaggle Writeup](docs/KAGGLE_WRITEUP.md) · [Demo Video Script](docs/DEMO_CHECKLIST.md) · [Architecture Rules](AGENTS.md)**

</div>

---

## 🕯️ What Is *The Hollow Door*?

**THE HOLLOW DOOR** transforms the classical and generalized **Monty Hall Problem** from a dry classroom paradox into a tense, full-screen 2D subterranean survival game inspired by the mood of *Dark Souls*, *Hades*, and indie psychological horror roguelikes.

You awaken as a **Lantern-Bearer** trapped inside **The Hollow**—an underground stone sanctum lit only by tallow candles and the swinging oil lantern in your hand. On every depth:
- **Every wrong door has teeth**: False thresholds unleash starving **Hollow Stalkers**, armored **Weeping Sentinels**, **Choirs of Teeth**, and **Iron Blood-Snares** right from Depth I.
- **Mathematics is your sharpest weapon**: An informed, manipulative apparition (**The Ghost**, powered server-side by **Google Gemini**) knowingly banishes false doors, physically permutes stone monoliths across the wall, tests your mind with **Blood Omen Riddles**, and tempts you with **Sacrificial Blood Pacts**.
- **Tactical Turn-Based Combat**: When variance turns against you and a beast breaks free, survive through telegraphed **Iron Ward Parries & Ripostes**, critical sword strikes, scavenged sabres/bucklers, healing phials, or stamina-governed escapes.

---

## 🚀 Built Vividly with the Google Ecosystem

**THE HOLLOW DOOR** showcases a production-grade, end-to-end **Google AI & Cloud** architecture:

| Google Product / Technology | Role in *The Hollow Door* |
| :--- | :--- |
| **Google Gemini (`gemini-3.5-flash-lite` / `gemini-4-hydrogen`)** | Powers **The Ghost of the Threshold**—generating context-aware psychological **Whispers**, reactive taunts, and velvet-menace **Bargain** pitches that evolve with player habits. |
| **Google Nano Banana (Gemini Image Generation)** | Created all original dark-fantasy painted boss portraits (*Hollow Stalker*, *Weeping Sentinel*, *Choir of Teeth*, *Abyssal Warden*) and the underground cathedral key art (`public/art/`). |
| **Official Google GenAI SDK (`google-genai >= 3.8`)** | Server-side Python integration utilizing both the **Stateful Gemini Interactions API** (`client.interactions.create` with `previous_interaction_id` session memory) and structured `generate_content` JSON schema enforcement. |
| **Structured Outputs + Pydantic Guardrails** | Every Gemini response is constrained via `response_format={"type": "text", "mime_type": "application/json", "schema": ...}` and validated by Pydantic—ensuring zero broken UI states and zero mechanical hallucinations. |
| **Google Cloud Run (Scale-to-Zero)** | Single-container multi-stage `Dockerfile` serving both the compiled Vite/Phaser SPA and FastAPI backend on `0.0.0.0:$PORT`, scaling cleanly to `0` idle instances to preserve free-tier / event credits. |
| **Google Cloud Build & Artifact Registry** | Zero-local-Docker cloud build pipeline (`gcloud run deploy --source .`) for reproducible one-command public deployment. |
| **Google Fonts (`Cinzel Decorative`, `Cormorant Garamond`, `JetBrains Mono`)** | Establishes the ancient illuminated-manuscript and carved-bronze dark-fantasy typography across HUD, doors, and Ghost seances. |
| **Google Antigravity** | Engineered, tested, visually redesigned, and verified end-to-end inside Google DeepMind's agentic IDE. |

---

## 🏛️ Architectural Integrity: Deterministic Math vs. Generative AI

A core engineering guarantee of **THE HOLLOW DOOR** is **strict Zero-Leak Isolation** between game rules and generative AI:

```mermaid
flowchart LR
    subgraph Browser["Browser Client (React + Phaser 3 + Web Audio)"]
        P["Full-Bleed 2D Sanctum\nDynamic Lantern Lightmap"]
        R["Threshold Ritual & Moving Doors\nFramer Motion Permutations"]
        C["Tactical Monster Arena\nStrike · Iron Parry · Flee"]
    end

    subgraph Server["Google Cloud Run — FastAPI Authoritative Engine"]
        E["Probability & Permutation Engine\nExact Bayes: 1/N vs (N-1)/N(N-1-k)"]
        M["Combat & Relic State Machine\nTelegraphed Cleaves & Omen Sight"]
        G["Ghost Narrative Service\ngoogle-genai SDK + Offline Fallback"]
    end

    subgraph GoogleAI["Google Gemini Platform"]
        I["Gemini Interactions API\ngemini-3.5-flash-lite\nStructured JSON + Session Memory"]
    end

    P <-->|Sanitized Public JSON| E
    R <-->|Door IDs & Slot Swaps| E
    C <-->|Server-Calculated Rolls| M
    G <-->|Public Odds & Habits ONLY\nNever Secret Outcomes| I
```

- **Zero Outcome Leakage**: Unopened door outcomes (`prize`, `monster`, `trap`, `cache`) never leave the FastAPI server—and are **never even included in Gemini's system or user prompts**, making prompt-injection spoilers impossible by construction.
- **100% Playable Offline Fallback**: If `GEMINI_API_KEY` is omitted or rate-limited, the built-in **Sanctum Chronicle Engine** seamlessly voices context-aware Whispers, verified Riddles, and Blood Bargains.

---

## ⚔️ Gameplay Highlights

1. **Full-Bleed Subterranean World (`Phaser 3`)**
   - Irregular staggered ashlar flagstones, carved threshold steps, hanging iron chains, fluted columns, broken classical statues, flickering candle clusters, drifting fog ribbons, and a **real-time dynamic darkness lightmap** cut by your swinging oil lantern.
   - Multi-frame animated **Lantern-Bearer** sprite, **Veiled Ghost Apparition**, and interactive **Inscribed Steles**, **Tarnished Reliquaries**, and **Silver Ash Braziers**.
2. **Escalating Probability Trials**
   - **Depth I (`3 Doors`)**: Classical Monty Hall (`1/3` Stay vs `2/3` Switch) where false doors unleash a **Hollow Stalker**.
   - **Depth II (`4 Doors`)**: `1/4` vs `3/8` odds, **Threshold Sabre** discovery, **Blood Bargains**, and **Iron Blood-Snares**.
   - **Depth III (`Moving Doors`)**: Stone monoliths physically swap slots in dust after the reveal—track your carved sigil (`🜂 🜄 🜁`) or raise your lantern!
   - **Depth IV–VI+ (`Endless Deep Hollow`)**: 4–6 permuting doors, multi-door reveals, **Weeping Sentinels**, **Choirs of Teeth**, and the **Abyssal Warden**.
3. **High-Stakes Ghost Communion**
   - **Whisper**: Ask freeform questions or receive eerie psychological reads on your Stay/Switch habits.
   - **Riddle (Blood Omen Sight)**: Solve chamber-bound probability & combat riddles to mark a false door with a **Blood Omen Warning** (`+16 Endurance, +65 Score`)—or pay a `-10 HP` blood-tithe if wrong!
   - **Bargain**: Sacrifice Vitality, Endurance, or Luck for `+1 Extra Revealed Door`, a **Moonlit Rapier**, or an **Aegis Ward**.
4. **Treatise of the Astrolabe (Monte Carlo Verifier)**
   - Run `6,000+` live server-side trials (`POST /api/simulate`) from the HUD to empirically verify Bayesian Stay vs. Switch win rates for any `(N, k)` chamber.

---

## 🛠️ Local Quickstart

### 1. Clone & Configure
```bash
git clone https://github.com/mahekkksethi/the-hollow-door.git
cd the-hollow-door
cp .env.example .env
# Optional: Add GEMINI_API_KEY=your_key in .env for live Gemini Ghost narration
```

### 2. Install & Run Backend (Python 3.11+ / FastAPI)
```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest backend/tests -v
```

### 3. Build Frontend & Launch Single-Server Experience
```powershell
npm install
npm run build
.\.venv\Scripts\uvicorn.exe backend.main:app --host 127.0.0.1 --port 8080
```
Open **`http://127.0.0.1:8080`** in your browser *(or run `npm run dev` on port `5173` during active UI development)*.

---

## ☁️ One-Command Google Cloud Run Deployment (Scale-to-Zero)

The included multi-stage [`Dockerfile`](Dockerfile) compiles the React + Phaser 3 bundle and serves both static assets and `/api/*` endpoints from a single stateless FastAPI container on `$PORT`:

```bash
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

gcloud run deploy the-hollow-door \
  --source . \
  --region us-central1 \
  --min-instances 0 \
  --max-instances 3 \
  --memory 512Mi \
  --no-invoker-iam-check \
  --set-env-vars="GEMINI_MODEL=gemini-3.5-flash-lite"
```
*(To attach your Gemini key securely in Cloud Run, pass `--set-env-vars="GEMINI_API_KEY=...,GEMINI_MODEL=gemini-3.5-flash-lite"` or mount via Secret Manager—never commit `.env` to Git.)*

---

## 📦 Hackathon Deliverables Index

- **Kaggle Writeup (`< 1,500 words`)**: [`docs/KAGGLE_WRITEUP.md`](docs/KAGGLE_WRITEUP.md)
- **Public GitHub Repository**: [`https://github.com/mahekkksethi/the-hollow-door`](https://github.com/mahekkksethi/the-hollow-door)
- **Demo Video Recording Script**: [`docs/DEMO_CHECKLIST.md`](docs/DEMO_CHECKLIST.md)
- **Container & Cloud Run Spec**: [`Dockerfile`](Dockerfile)

---

## 🎮 Controls

| Input | Action |
| :--- | :--- |
| **`W A S D` / Arrow Keys** | Walk the subterranean sanctum |
| **`E` / Mouse Click** | Touch doors, commune with The Ghost, open reliquaries, read steles |
| **`Mouse`** | Ritual Stay/Switch decisions, Ghost riddles/bargains, tactical combat |
| **`ESC`** | Rest Lantern (Pause / Restart / Astrolabe Codex) |
