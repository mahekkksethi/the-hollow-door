# THE HOLLOW DOOR
### A Dark-Fantasy Survival Game Where Probability Becomes a Matter of Life and Death

## 1. Vision: Turning Conditional Probability into Psychological Survival

Most demonstrations of the Monty Hall Problem treat probability like a spreadsheet: choose a box, reveal a percentage, repeat.

THE HOLLOW DOOR asks a different question:

*Can you still trust mathematics when ancient stone doors shift in the darkness, monsters wait behind false choices, and a mysterious Ghost remembers every decision you've made?*

THE HOLLOW DOOR is an original browser-based, 2D dark-fantasy psychological horror and probability survival game. It transforms the classical Monty Hall Problem into an immersive experience combining exploration, Bayesian reasoning, resource management, combat and AI-powered storytelling.

Built with Phaser 3, React, TypeScript, FastAPI and Google's GenAI technology, the game places players in the role of a Lantern-Bearer descending into an ancient subterranean world. Every decision carries uncertainty, and understanding probability can mean the difference between discovering a Sanctuary Key and encountering something far more dangerous.

## 2. Core Gameplay: An Expedition into the Unknown

Players awaken inside The Hollow, an underground sanctuary of ancient stone chambers, mysterious relics, shifting architecture and dangerous creatures.

### A. Atmospheric 2D Exploration

Powered by Phaser 3, the game features a top-down environment navigated using WASD or arrow keys.

Players explore chambers illuminated by a flickering lantern, discover inscriptions, interact with ancient relics, collect weapons and healing resources, and uncover clues left behind by previous travellers.

The visual identity combines obsidian stone, weathered architecture, tarnished bronze and atmospheric lighting. Original dark-fantasy artwork, including monster portraits and environmental key art, was generated using Google Nano Banana.

Exploration is not merely decorative: discovering resources and clues can influence how players approach subsequent encounters.

### B. The Monty Hall Trials

At the heart of the game lies a sequence of increasingly challenging probability trials.

Every chamber contains a hidden Sanctuary Key behind one of several doors. Players select a door, after which an informed host reveals one or more losing alternatives. The player must decide whether to stay or switch.

**Depth I — The Beginning**

Three stationary doors introduce the classical Monty Hall Problem. Staying preserves a 1/3 probability of winning, while switching increases the probability to 2/3.

**Depth II — Four Arches of Iron**

Four doors introduce generalized probability. With one informed losing door revealed, switching to either one particular remaining rival door gives a probability of 3/8, while holding the original choice retains 1/4.

**Depth III — The Moving Doors**

The architecture itself becomes an adversary. After a losing door is revealed, the remaining doors physically exchange positions. Players must track their immutable identities rather than relying on where a door originally stood.

**Deeper Chambers**

Later stages introduce additional doors, multiple reveals, more complex permutations, hazards and increasingly dangerous encounters.

**The Astrolabe of Probability**

An in-game Monte Carlo simulation tool allows players to experiment with different numbers of doors and reveals. By running thousands of trials, players can compare empirical outcomes against theoretical Bayesian probabilities.

The intention is to make probability something players experience, investigate and verify rather than simply read about.

### C. Combat and Survival

A wrong decision can trigger an encounter with the creatures inhabiting The Hollow.

Players face enemies such as the Hollow Stalker, Weeping Sentinel, Choir of Teeth and Abyssal Warden.

Combat uses a turn-based system involving attacks, defensive actions, stamina, healing resources and escape decisions.

Enemy attacks can be telegraphed, allowing players to respond strategically. A successful defensive action against a powerful attack can reduce incoming damage and create an opportunity for a counterattack.

Health, stamina, equipment and resources become part of the larger survival experience.

## 3. The Ghost: Where Artificial Intelligence Meets Storytelling

The Ghost of the Threshold is more than a conventional tutorial character. It is the mysterious presence guiding players through The Hollow.

Through three interaction modes, players can seek information, solve riddles or negotiate dangerous bargains.

- **Whisper:** Receive cryptic hints and narrative responses.
- **Riddle:** Solve mathematical and environmental puzzles to uncover useful clues.
- **Bargain:** Accept narrative trade-offs involving health, resources or advantages in future encounters.

The project integrates Google's official `google-genai` Python SDK to support AI-powered narrative interactions through the backend.

Structured outputs are validated using Pydantic, helping maintain consistent dialogue responses.

An important architectural decision separates generative AI from deterministic game mechanics. Prize placement, host reveals, probability calculations and combat outcomes belong to the Python game engine. The language model provides narrative depth but does not determine hidden outcomes or change the mathematical rules.

An offline fallback also allows the core experience to remain playable without a configured Gemini API key.

## 4. Google Technology and Development Stack

Google's ecosystem played an important role in the project's development and creative direction.

**Google Gemini and the GenAI SDK**

Used to build the optional AI-driven Ghost interaction system, enabling contextual narrative responses while keeping game mechanics independently controlled.

**Google Nano Banana**

Used to generate original dark-fantasy artwork, including the game's monster portraits and cathedral-inspired environmental artwork.

**Google Antigravity**

Served as the agentic development environment, supporting implementation, code integration, debugging and iteration across the frontend and backend.

**Google Fonts**

Typography choices such as Cinzel Decorative, Cormorant Garamond and JetBrains Mono help establish the game's distinctive visual identity.

**Backend and Deployment**

The application uses FastAPI and Pydantic for backend services, with React, TypeScript and Phaser 3 powering the frontend. Docker packages the application into a portable deployment.

The public version is deployed on Render, while the repository retains its Docker configuration for portability.

## 5. Engineering Challenges and Mathematical Integrity

One of the central engineering challenges was translating a probability puzzle into interactive mechanics without compromising its mathematical correctness.

The host must follow an informed reveal policy: it cannot reveal the player's selected door or the hidden winning door.

For a game with N doors, one winning door and k informed losing reveals, the probability of switching to one uniformly selected remaining rival door is:

\[
P(\text{switch to one door}) =
\frac{N-1}{N(N-1-k)}
\]

This is distinct from the probability of switching to any of the remaining unopened alternatives collectively.

Moving Doors introduces another challenge: physical position must not be confused with door identity. The game therefore tracks door identities independently of their changing positions.

The project also separates deterministic game logic from AI-generated narrative, ensuring that probability and combat outcomes remain under application control.

Automated tests cover probability calculations, host-reveal constraints, door permutations, simulation behaviour and combat mechanics.

## 6. Conclusion

THE HOLLOW DOOR explores how mathematics can become part of an experience rather than remain confined to a classroom exercise.

By combining Bayesian reasoning with exploration, psychological horror, survival mechanics and AI-powered storytelling, the project transforms a familiar probability problem into a world of uncertainty and consequential decisions.

In The Hollow, the player is free to choose a door.

The mathematics determines what happens next.

**Experience the game**

- Live project: https://the-hollow-door.onrender.com
- Public source code: https://github.com/mahekkksethi/the-hollow-door
