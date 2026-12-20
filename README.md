# Evader: The Cash Heist

[![CI](https://github.com/prayagsoni-08/evader/actions/workflows/ci.yml/badge.svg)](https://github.com/prayagsoni-08/evader/actions/workflows/ci.yml)

A browser-based, turn-based strategy game in which two opposing teams compete on a dynamic grid. Play against computer-controlled opponents or create a real-time multiplayer room with friends.

**[Play the game](https://evader.vercel.app)** · Built with HTML, CSS, vanilla JavaScript and Supabase Realtime.

## Gameplay preview

![Multiplayer game board during a live two-player match](docs/screenshots/multiplayer-board.png)

## Gameplay

- Choose the heist crew or police, with configurable team sizes and board dimensions.
- Move one square at a time. The crew tries to reach the exit, while the police try to capture a crew member.
- Collect cash to relocate the exit and cash positions.
- Place barricades instead of moving a police piece; barricades must preserve board connectivity.
- Play solo against heuristic computer opponents or join a multiplayer room using a room code.

## Engineering highlights

| Component | Implementation |
| --- | --- |
| Grid traversal | Breadth-first search (BFS) for reachability, connectivity and shortest-path distances |
| Computer opponent | Legal-move enumeration and distance-based heuristic scoring |
| Multiplayer lobby | Supabase Realtime Presence for room discovery and player presence |
| State synchronization | Realtime Broadcast, host-coordinated board snapshots and revision tracking |
| Host migration | Host re-election from remaining participants |
| Room passwords | Web Crypto API and PBKDF2-based derivation for current password rooms |
| Turn management | Sequential team actions, timeout handling and computer-controlled fallback |

### Architecture

```mermaid
flowchart LR
    UI[Browser UI] --> Logic[Board rules and turn state]
    Logic <--> Bot[Heuristic opponent]
    Logic <--> Sync[Room synchronization]
    Sync <--> RT[Supabase Realtime]
    RT <--> Peer[Other players]
```

The multiplayer implementation uses a participating browser as the room coordinator rather than a dedicated authoritative game server. Players exchange proposed and canonical board snapshots; the host checks turn ownership, revision numbers, board invariants and proposed move transitions before advancing the shared revision. Illegal movement, unexpected ownership changes and unrelated piece mutations are rejected.

## Run locally

Requirements: Git, a modern browser and Python 3 (or any static HTTP server). Internet access is needed to load Supabase's client library and use online multiplayer.

```bash
git clone https://github.com/prayagsoni-08/evader.git
cd evader
python -m http.server 8000
```

Open `http://localhost:8000`. There is no package installation or build step.

### Multiplayer configuration

To use your own Supabase project, replace the project URL and browser-safe publishable key in `supabase-config.js`:

```js
window.EVADER_SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT_REF.supabase.co",
  publishableKey: "YOUR_PUBLISHABLE_KEY"
};
```

The project must support the Realtime Presence and Broadcast channels used by the game. Review channel access and authorization before publicly deploying your own instance. Never place a secret or service-role key in browser code. Password-protected rooms require a secure browser context (HTTPS or localhost).

## Repository structure

```text
evader/
├── index.html           # Screens, lobby, board and dialogs
├── style.css            # Layout and visual styling
├── script.js            # UI, turn controller and multiplayer synchronization
├── src/
│   ├── board-rules.mjs  # Movement, pathfinding, bot scoring and validation
│   └── room-crypto.mjs  # Password derivation and random room identifiers
├── tests/               # Board rules, transitions and room crypto tests
├── supabase-config.js   # Browser-side Supabase configuration
├── assets/              # AI-generated game artwork and synthesized audio
└── tools/generate_audio.py  # Reproducible original audio generator
```

## Manual verification

1. Start a solo game and verify legal moves, capture, exit and turn transitions.
2. Place a barricade and verify that disconnected board layouts are rejected.
3. Open two browser sessions, create a room and join it from the second session.
4. Check that both players see the same board after each turn.
5. Disconnect the room host and observe host migration and subsequent turns.

These are suggested end-to-end checks. Automated tests import the actual modules and can be run with Node.js (22.13 or newer):

```bash
node --test tests/*.test.cjs
```

GitHub Actions runs JavaScript syntax checks and these tests on every push and pull request, using Node.js 24. No package installation or Supabase credentials are required.

## Current limitations

- The browser is part of the trust boundary. Snapshot validation is not a complete authoritative anti-cheat system.
- Multiplayer sessions depend on Realtime connectivity and active browser participants.
- Rendering, turn orchestration and Realtime networking still share the main controller; board rules and room cryptography are separate modules.
- Core snapshot and transition checks are tested; full browser and network regression tests are not yet automated.

## Author and assets

Developed by [Prayag Soni](https://github.com/prayagsoni-08) as a personal software engineering project. See [asset provenance and licensing](ASSET-LICENSES.md) for verified dependency licenses and the game's independent artwork and synthesized soundtrack. Evader is not affiliated with any entertainment franchise.
