import express from "express";
import http from "http";
import cors from "cors";
import { Server, Socket } from "socket.io";
import { RoomManager, roomChannel } from "./roomManager";
import { GameSettings } from "./types";

const PORT = Number(process.env.PORT) || 4000;
const ORIGIN = process.env.CLIENT_ORIGIN || "*";

const app = express();
app.use(cors({ origin: ORIGIN }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: ORIGIN, methods: ["GET", "POST"] },
  pingInterval: 10000,
  pingTimeout: 8000,
});

const manager = new RoomManager(io);

app.get("/health", (_req, res) => res.json({ ok: true, rooms: manager.roomCount() }));

type Ack<T> = (res: T) => void;

io.on("connection", (socket: Socket) => {
  // ---- room lifecycle ----

  socket.on("room:create", (name: string, ack: Ack<any>) => {
    const room = manager.create();
    const res = room.addPlayer(name);
    if ("error" in res) return ack({ error: res.error });
    room.attachSocket(res.playerId, socket.id);
    socket.data.roomCode = room.code;
    socket.data.playerId = res.playerId;
    socket.join(roomChannel(room.code));
    ack({ roomCode: room.code, playerId: res.playerId, token: res.token });
    // addPlayer() already broadcast room:state before this socket had joined
    // the channel, so send it directly here too or the host would be stuck
    // with no state until some other event happens to re-broadcast it.
    socket.emit("room:state", { snapshot: room.snapshot(), ...room.phasePayload() });
    socket.emit("room:customPrompts", { prompts: room.customPromptsPublic(true) });
  });

  socket.on("room:join", ({ code, name }: { code: string; name: string }, ack: Ack<any>) => {
    const room = manager.get(code);
    if (!room) return ack({ error: "Room not found. Double-check the code." });
    const res = room.addPlayer(name);
    if ("error" in res) return ack({ error: res.error });
    room.attachSocket(res.playerId, socket.id);
    socket.data.roomCode = room.code;
    socket.data.playerId = res.playerId;
    socket.join(roomChannel(room.code));
    ack({ roomCode: room.code, playerId: res.playerId, token: res.token });
    socket.emit("room:state", { snapshot: room.snapshot(), ...room.phasePayload() });
    socket.emit("room:customPrompts", { prompts: room.customPromptsPublic(true) });
  });

  socket.on(
    "room:rejoin",
    ({ code, playerId, token }: { code: string; playerId: string; token: string }, ack: Ack<any>) => {
      const room = manager.get(code);
      if (!room) return ack({ error: "That room no longer exists." });
      const res = room.reconnect(playerId, token, socket.id);
      if (!res.ok) return ack({ error: res.error });
      socket.data.roomCode = room.code;
      socket.data.playerId = playerId;
      socket.join(roomChannel(room.code));
      ack({ ok: true });
      socket.emit("room:state", { snapshot: room.snapshot(), ...room.phasePayload() });
      socket.emit("room:customPrompts", { prompts: room.customPromptsPublic(true) });
      for (const m of room.chatLog) socket.emit("chat:message", m);
    }
  );

  function currentRoom() {
    const code = socket.data.roomCode as string | undefined;
    return code ? manager.get(code) : undefined;
  }

  socket.on("room:leave", () => {
    const room = currentRoom();
    const playerId = socket.data.playerId as string | undefined;
    if (room && playerId) room.disconnectPlayer(playerId);
    socket.leave(roomChannel(room?.code ?? ""));
  });

  // ---- settings & prompts ----

  socket.on("settings:update", (partial: Partial<GameSettings>, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    const res = room.updateSettings(socket.data.playerId, partial);
    ack?.(res);
  });

  socket.on("prompts:submitCustom", (text: string, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.submitCustomPrompt(socket.data.playerId, text));
  });

  socket.on("prompts:review", ({ promptId, decision }: { promptId: string; decision: "approved" | "rejected" }, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.reviewCustomPrompt(socket.data.playerId, promptId, decision));
  });

  // ---- game flow ----

  socket.on("game:start", (ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.startGame(socket.data.playerId));
  });

  socket.on("game:answer", ({ promptId, text }: { promptId: string; text: string }, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.submitAnswer(socket.data.playerId, promptId, text));
  });

  socket.on("game:vote", ({ matchupId, choice }: { matchupId: string; choice: "A" | "B" }, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.submitVote(socket.data.playerId, matchupId, choice));
  });

  // ---- host controls ----

  socket.on("host:kick", ({ targetId }: { targetId: string }, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.kickPlayer(socket.data.playerId, targetId));
  });

  socket.on("host:transfer", ({ targetId }: { targetId: string }, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.transferHost(socket.data.playerId, targetId));
  });

  socket.on("host:endGame", (ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.endGameEarly(socket.data.playerId));
  });

  socket.on("host:playAgain", (ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    ack?.(room.playAgain(socket.data.playerId));
  });

  // ---- chat & reactions ----

  socket.on("chat:send", (text: string, ack: Ack<any>) => {
    const room = currentRoom();
    if (!room) return ack?.({ error: "Not in a room." });
    const res = room.addChatMessage(socket.data.playerId, text);
    ack?.("error" in res ? res : { ok: true });
  });

  socket.on("reaction:send", ({ targetAnswerId, emoji }: { targetAnswerId: string; emoji: string }) => {
    const room = currentRoom();
    if (!room) return;
    // Reactions are ephemeral and only allowed on the answer currently in play,
    // which also prevents them from leaking which matchup/vote is active elsewhere.
    if (!room.currentAnswerIds().has(targetAnswerId)) return;
    io.to(roomChannel(room.code)).emit("reaction:event", {
      id: `${Date.now()}-${Math.random()}`,
      targetAnswerId,
      emoji: String(emoji).slice(0, 8),
      fromPlayerId: socket.data.playerId,
    });
  });

  // ---- disconnect ----

  socket.on("disconnect", () => {
    const room = currentRoom();
    const playerId = socket.data.playerId as string | undefined;
    if (room && playerId) room.disconnectPlayer(playerId);
  });
});

server.listen(PORT, () => {
  console.log(`PromptWhip server listening on :${PORT}`);
});
