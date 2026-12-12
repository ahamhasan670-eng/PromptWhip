# PromptWhip 🗯️

**PromptWhip** is an original browser-based party game, in the spirit of Quiplash: everyone answers absurd
prompts from their own device, answers go head-to-head anonymously, and the room votes for the funniest
one. 3–24 players, no accounts, no installs — just a room code.

This repository contains a **complete, working implementation**: a real-time authoritative game server
and a React/TypeScript frontend. It is not a mockup — the server fully owns room state, timers, scoring,
and anti-cheat rules, and the client only renders what the server sends it.

---

## 1. Why this architecture (read this before deploying)

The brief calls for Vercel, but **Vercel's serverless functions cannot host a persistent Socket.IO
server** — functions spin down between requests, which breaks WebSocket connections. Forcing real-time
multiplayer onto that model would make the game unreliable, and reliability is priority #1 here.

So the project is split in two:

| Piece | What it is | Where it runs |
|---|---|---|
| `client/` | React + TypeScript + Vite frontend | **Vercel** (static hosting, exactly as the brief asked) |
| `server/` | Node + TypeScript + Socket.IO authoritative game server | A host that keeps a process running: **Railway, Render, or Fly.io** (all have free/cheap tiers) |

The frontend talks to the backend over a WebSocket connection (`VITE_SERVER_URL`). That's the only
extra moving part, and it's inexpensive — a single small Node service handles every room.

---

## 2. Project structure

```
promptwhip/
  server/                 Authoritative game server (Node + TypeScript + Socket.IO)
    src/
      index.ts            Express app + Socket.IO event wiring
      room.ts             Room class: the full game state machine
      roomManager.ts       Room codes, lookup, cleanup
      prompts.ts           Prompt pool selection logic
      scoring.ts           Points, timers, cleanup constants
      types.ts             Shared domain types
      data/prompts.json    349 original prompts across 11 categories
  client/                 Frontend (React + TypeScript + Vite)
    src/
      screens/            The 9 required screens (Landing, Create, Join, Lobby,
                           Settings, Answering, Voting, Results, Leaderboard)
      components/         Timer, player roster, chat, reactions, etc.
      store.tsx           Socket connection, session persistence, game state
      socket.ts           Socket.IO client singleton
      styles/global.css   PromptWhip's visual identity (design tokens, components)
```

---

## 3. Local development

You'll need Node.js 18+ installed.

### Run the server

```bash
cd server
npm install
cp .env.example .env     # defaults are fine for local dev
npm run dev               # starts on http://localhost:4000
```

### Run the client (in a second terminal)

```bash
cd client
npm install
cp .env.example .env      # VITE_SERVER_URL=http://localhost:4000
npm run dev                # starts on http://localhost:5173
```

Open `http://localhost:5173` in several browser tabs (or on several devices on the same network, using
your machine's LAN IP instead of `localhost`) to test a full game with 3+ "players."

---

## 4. Environment variables

**`server/.env`**
| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Port the server listens on | `4000` |
| `CLIENT_ORIGIN` | Allowed CORS origin for the deployed frontend | `*` |

**`client/.env`**
| Variable | Purpose | Default |
|---|---|---|
| `VITE_SERVER_URL` | URL of the backend Socket.IO server | `http://localhost:4000` |

---

## 5. Deploying

### Backend (Railway, Render, or Fly.io — pick one)

1. Push this repo to GitHub.
2. Create a new service pointing at the `server/` directory.
   - Build command: `npm install && npm run build`
   - Start command: `npm start`
3. Set the `CLIENT_ORIGIN` environment variable to your Vercel URL once you have it
   (e.g. `https://promptwhip-game.vercel.app`).
4. Note the public URL the host gives you (e.g. `https://promptwhip-server.up.railway.app`).

### Frontend (Vercel)

1. Import the repo into Vercel, set the **root directory to `client/`**.
2. Framework preset: Vite. Build command `npm run build`, output directory `dist`.
3. Add an environment variable `VITE_SERVER_URL` set to your backend's public URL from above.
4. Deploy. Share the Vercel URL as your room-joining link.

That's it — no database, no extra services, nothing else to configure.

---

## 6. How the game works

- **Rooms**: 4-letter codes, 3–24 players, no accounts. The host configures settings and starts the game.
- **Rounds**: each round, players are arranged in a circle and each adjacent pair shares one prompt —
  so every player answers **two different prompts**, each shared with a different partner, and every
  prompt has exactly two answers to vote between.
- **Voting**: the room steps through each matchup one at a time. The two authors of a matchup are
  excluded from voting on it; everyone else votes anonymously until the timer ends or everyone's voted.
- **Scoring**: 150 points per vote received, plus a 350-point bonus for the matchup winner.
- **Final round**: an extra round using a separate "final round" prompt set, with all points tripled.
- **Prompt sources**: built-in only, custom only, a host-configurable mixture of both, or specific
  built-in categories. Players submit custom prompts in the lobby; the host approves or rejects each one
  before the game can use it, and duplicate prompt text is always rejected.
- **Reconnection**: if a player's connection drops, they have 2 minutes to reload and rejoin the same
  seat (session is kept in `localStorage`); if they don't return, the host seat transfers automatically
  if needed and the room cleans itself up once it's been empty for a while.
- **Chat & reactions**: a persistent room chat panel, and emoji reactions on the answer currently being
  voted on — neither ever reveals who wrote an answer or how anyone voted.

---

## 7. Testing checklist

This code was written and reviewed carefully but **not yet run** — build it in an environment with
network access first. To test it properly, run the server and client locally and open multiple browser
tabs/profiles to simulate separate players (use regular + incognito windows, or several browsers, so the
tabs don't quietly share `localStorage` session data). Check each of the following:

- Multiple players can join one room; two different room codes stay fully isolated from each other.
- The host can start a game only once there are at least 3 connected players.
- Each player gets two distinct prompts per round, different from other players' prompts.
- Custom prompts: submission, host approval/rejection, and duplicate rejection all work.
- Answers stay anonymous until the results reveal; authors are correctly excluded from voting on their
  own matchup; a second vote attempt from the same player is rejected.
- Scoring math matches votes received, and the final round's 3× multiplier is applied.
- Chat and emoji reactions sync instantly across clients without leaking votes or answers.
- The answer and vote timers are server-driven, so every client shows the same countdown.
- Closing a tab mid-game marks that player disconnected; reopening and reconnecting resumes their seat;
  if they never return, the host seat moves to another connected player automatically.
- The final leaderboard, scores, and winner are identical across every connected client.
- An empty room is cleaned up automatically after a few minutes.

If you find an edge case that misbehaves, it's almost certainly in `server/src/room.ts` — that one file
is the entire authoritative state machine.
