import { nanoid } from "nanoid";
import {
  GamePhase,
  GameSettings,
  DEFAULT_SETTINGS,
  PlayerPublic,
  PromptRecord,
  Answer,
  Matchup,
  MatchupResult,
  ChatMessage,
  RoomStateSnapshot,
  MIN_PLAYERS,
  MAX_PLAYERS_HARD_CAP,
} from "./types";
import { buildPromptPool, getFinalRoundPrompts } from "./prompts";
import {
  POINTS_PER_VOTE,
  WIN_BONUS,
  FINAL_ROUND_MULTIPLIER,
  RESULTS_REVEAL_MS,
  ROUND_LEADERBOARD_MS,
  RECONNECT_GRACE_MS,
} from "./scoring";

interface InternalPlayer {
  id: string;
  token: string; // secret used to authenticate a reconnect
  name: string;
  isHost: boolean;
  connected: boolean;
  score: number;
  socketId: string | null;
  disconnectTimer: NodeJS.Timeout | null;
  joinedDuringLobby: boolean;
  votesReceived: number;
}

interface CustomPromptSubmission extends PromptRecord {
  status: "pending" | "approved" | "rejected";
}

interface MatchupSlot {
  matchupId: string;
  promptId: string;
  promptText: string;
  playerA: string;
  playerB: string;
}

type Emitter = (event: string, payload: unknown) => void;
type RoomEmitter = (event: string, payload: unknown, exceptPlayerId?: string) => void;

export class Room {
  readonly code: string;
  players = new Map<string, InternalPlayer>();
  settings: GameSettings = { ...DEFAULT_SETTINGS };
  phase: GamePhase = "lobby";
  currentRound = 0;
  isFinalRound = false;
  phaseEndsAt: number | null = null;

  customPrompts: CustomPromptSubmission[] = [];
  promptPool: PromptRecord[] = [];
  poolIndex = 0;

  // Per-round working state
  playerPrompts = new Map<string, PromptRecord[]>(); // playerId -> their 2 prompts this round
  answers = new Map<string, Answer>(); // answerId -> answer
  answersByPlayerPrompt = new Map<string, string>(); // `${playerId}:${promptId}` -> answerId
  matchupQueue: MatchupSlot[] = [];
  matchupIndex = 0;
  currentMatchup: Matchup | null = null;
  lastResult: MatchupResult | null = null;
  roundResults: MatchupResult[] = [];

  chatLog: ChatMessage[] = [];

  private timer: NodeJS.Timeout | null = null;
  private emptyRoomTimer: NodeJS.Timeout | null = null;
  private broadcast: RoomEmitter;
  private onEmptyForTooLong: () => void;

  constructor(code: string, broadcast: RoomEmitter, onEmptyForTooLong: () => void) {
    this.code = code;
    this.broadcast = broadcast;
    this.onEmptyForTooLong = onEmptyForTooLong;
  }

  // ---------- helpers ----------

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private connectedPlayers(): InternalPlayer[] {
    return [...this.players.values()].filter((p) => p.connected);
  }

  private publicPlayers(): PlayerPublic[] {
    return [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      connected: p.connected,
      score: p.score,
      votesReceived: p.votesReceived,
      hasSubmittedAnswer:
        this.phase === "answering"
          ? (this.playerPrompts.get(p.id) ?? []).every((pr) =>
              this.answersByPlayerPrompt.has(`${p.id}:${pr.id}`)
            )
          : undefined,
    }));
  }

  snapshot(): RoomStateSnapshot {
    return {
      code: this.code,
      phase: this.phase,
      hostId: [...this.players.values()].find((p) => p.isHost)?.id ?? "",
      settings: this.settings,
      players: this.publicPlayers(),
      currentRound: this.currentRound,
      totalRounds: this.settings.rounds,
      isFinalRound: this.isFinalRound,
      phaseEndsAt: this.phaseEndsAt,
    };
  }

  /** Extra payload merged into the snapshot depending on the current phase. */
  phasePayload(): Record<string, unknown> {
    switch (this.phase) {
      case "answering":
        return { prompts: Object.fromEntries(this.playerPrompts) };
      case "voting":
        return {
          matchup: this.currentMatchup,
          excludedPlayerIds: this.matchupAuthors() ?? [],
          matchupNumber: this.matchupIndex + 1,
          totalMatchups: this.matchupQueue.length,
        };
      case "results":
        return { result: this.lastResult, matchupNumber: this.matchupIndex, totalMatchups: this.matchupQueue.length };
      case "leaderboard":
        return { roundResults: this.roundResults };
      case "game-over":
        return { finalLeaderboard: this.publicPlayers().sort((a, b) => b.score - a.score) };
      default:
        return {};
    }
  }

  private emitState() {
    this.broadcast("room:state", { snapshot: this.snapshot(), ...this.phasePayload() });
  }

  private cancelEmptyTimer() {
    if (this.emptyRoomTimer) clearTimeout(this.emptyRoomTimer);
    this.emptyRoomTimer = null;
  }

  private maybeStartEmptyTimer() {
    if (this.connectedPlayers().length === 0) {
      this.cancelEmptyTimer();
      this.emptyRoomTimer = setTimeout(() => this.onEmptyForTooLong(), RECONNECT_GRACE_MS * 2);
    }
  }

  // ---------- player management ----------

  addPlayer(name: string): { playerId: string; token: string } | { error: string } {
    if (this.phase !== "lobby") {
      return { error: "This game has already started — ask the host for a fresh room code." };
    }
    if (this.connectedPlayers().length >= Math.min(this.settings.maxPlayers, MAX_PLAYERS_HARD_CAP)) {
      return { error: "This room is full." };
    }
    const trimmed = name.trim().slice(0, 20) || "Player";
    const duplicate = [...this.players.values()].some(
      (p) => p.connected && p.name.toLowerCase() === trimmed.toLowerCase()
    );
    const finalName = duplicate ? `${trimmed} ${Math.floor(Math.random() * 90 + 10)}` : trimmed;

    const id = nanoid(10);
    const token = nanoid(24);
    const isHost = this.players.size === 0;
    this.players.set(id, {
      id,
      token,
      name: finalName,
      isHost,
      connected: true,
      score: 0,
      socketId: null,
      disconnectTimer: null,
      joinedDuringLobby: true,
      votesReceived: 0,
    });
    this.cancelEmptyTimer();
    this.emitState();
    return { playerId: id, token };
  }

  attachSocket(playerId: string, socketId: string) {
    const p = this.players.get(playerId);
    if (p) p.socketId = socketId;
  }

  reconnect(playerId: string, token: string, socketId: string): { ok: boolean; error?: string } {
    const p = this.players.get(playerId);
    if (!p || p.token !== token) return { ok: false, error: "Could not find your seat in this room." };
    p.connected = true;
    p.socketId = socketId;
    if (p.disconnectTimer) {
      clearTimeout(p.disconnectTimer);
      p.disconnectTimer = null;
    }
    this.cancelEmptyTimer();
    this.emitState();
    return { ok: true };
  }

  disconnectPlayer(playerId: string) {
    const p = this.players.get(playerId);
    if (!p) return;
    p.connected = false;
    p.socketId = null;
    this.emitState();
    p.disconnectTimer = setTimeout(() => this.removePlayer(playerId), RECONNECT_GRACE_MS);
    this.maybeStartEmptyTimer();
  }

  removePlayer(playerId: string) {
    const p = this.players.get(playerId);
    if (!p) return;
    const wasHost = p.isHost;
    this.players.delete(playerId);
    if (wasHost && this.players.size > 0) {
      const next = [...this.players.values()].find((x) => x.connected) ?? [...this.players.values()][0];
      if (next) next.isHost = true;
    }
    this.maybeStartEmptyTimer();
    this.emitState();
  }

  transferHost(currentHostId: string, targetId: string): { error?: string } {
    const host = this.players.get(currentHostId);
    const target = this.players.get(targetId);
    if (!host?.isHost) return { error: "Only the host can do that." };
    if (!target) return { error: "That player is no longer in the room." };
    host.isHost = false;
    target.isHost = true;
    this.emitState();
    return {};
  }

  kickPlayer(hostId: string, targetId: string): { error?: string } {
    const host = this.players.get(hostId);
    if (!host?.isHost) return { error: "Only the host can do that." };
    if (targetId === hostId) return { error: "You can't remove yourself." };
    this.removePlayer(targetId);
    return {};
  }

  // ---------- settings & prompts ----------

  updateSettings(hostId: string, partial: Partial<GameSettings>): { error?: string } {
    const host = this.players.get(hostId);
    if (!host?.isHost) return { error: "Only the host can change settings." };
    if (this.phase !== "lobby") return { error: "Settings can only change before the game starts." };
    const next: GameSettings = { ...this.settings, ...partial };
    next.maxPlayers = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS_HARD_CAP, next.maxPlayers));
    next.rounds = Math.max(1, Math.min(10, next.rounds));
    next.answerSeconds = Math.max(15, Math.min(180, next.answerSeconds));
    next.voteSeconds = Math.max(8, Math.min(60, next.voteSeconds));
    next.customPromptRatio = Math.max(0, Math.min(1, next.customPromptRatio));
    this.settings = next;
    this.emitState();
    return {};
  }

  submitCustomPrompt(playerId: string, text: string): { error?: string } {
    if (this.phase !== "lobby") return { error: "Custom prompts can only be added in the lobby." };
    const clean = text.trim().slice(0, 140);
    if (clean.length < 8) return { error: "Prompts need to be at least a few words." };
    const dup = this.customPrompts.some((p) => p.text.trim().toLowerCase() === clean.toLowerCase());
    if (dup) return { error: "That prompt has already been submitted." };
    this.customPrompts.push({
      id: nanoid(8),
      text: clean,
      category: "custom",
      isCustom: true,
      authorId: playerId,
      status: "pending",
    });
    this.emitState();
    this.broadcast("room:customPrompts", { prompts: this.customPromptsPublic(hostViewFor(this)) }, undefined);
    return {};
  }

  customPromptsPublic(isHost: boolean) {
    return this.customPrompts.map((p) => ({
      id: p.id,
      text: p.text,
      status: p.status,
      authorId: isHost ? p.authorId : undefined,
    }));
  }

  reviewCustomPrompt(hostId: string, promptId: string, decision: "approved" | "rejected"): { error?: string } {
    const host = this.players.get(hostId);
    if (!host?.isHost) return { error: "Only the host can review prompts." };
    const p = this.customPrompts.find((x) => x.id === promptId);
    if (!p) return { error: "Prompt not found." };
    p.status = decision;
    this.broadcast("room:customPrompts", { prompts: this.customPromptsPublic(true) }, undefined);
    return {};
  }

  // ---------- game flow ----------

  startGame(hostId: string): { error?: string } {
    const host = this.players.get(hostId);
    if (!host?.isHost) return { error: "Only the host can start the game." };
    if (this.phase !== "lobby") return { error: "The game has already started." };
    const count = this.connectedPlayers().length;
    if (count < MIN_PLAYERS) return { error: `You need at least ${MIN_PLAYERS} players to start.` };

    const approvedCustom = this.customPrompts
      .filter((p) => p.status === "approved")
      .map((p) => ({ id: p.id, text: p.text, category: p.category, isCustom: true, authorId: p.authorId }));

    this.promptPool = buildPromptPool(this.settings, approvedCustom);
    if (this.promptPool.length === 0) {
      return {
        error:
          this.settings.promptSource === "custom"
            ? "No custom prompts have been approved yet — approve some first or switch the prompt source."
            : "No prompts are available for the current settings.",
      };
    }
    this.poolIndex = 0;
    this.currentRound = 0;
    this.isFinalRound = false;
    for (const p of this.players.values()) p.score = 0;
    this.beginRound();
    return {};
  }

  private takePrompts(n: number, finalPool?: PromptRecord[]): PromptRecord[] {
    const source = finalPool ?? this.promptPool;
    const taken: PromptRecord[] = [];
    for (let i = 0; i < n; i++) {
      if (finalPool) {
        taken.push(source[i % source.length]);
      } else {
        if (this.poolIndex >= source.length) this.poolIndex = 0; // wrap if we somehow run out
        taken.push(source[this.poolIndex++]);
      }
    }
    return taken;
  }

  private beginRound() {
    this.clearTimer();
    this.answers.clear();
    this.answersByPlayerPrompt.clear();
    this.matchupQueue = [];
    this.matchupIndex = 0;
    this.currentMatchup = null;
    this.lastResult = null;
    this.roundResults = [];
    this.playerPrompts.clear();

    const isLastNormalRound = this.currentRound >= this.settings.rounds;
    if (this.currentRound > 0 && isLastNormalRound && !this.isFinalRound) {
      this.isFinalRound = true;
    } else if (!this.isFinalRound) {
      this.currentRound += 1;
    }

    const activePlayers = this.connectedPlayers();
    const order = shuffle(activePlayers.map((p) => p.id));
    const n = order.length;

    // Build a cycle so every player is paired with their circle-neighbors
    // for voting, but everyone answers the SAME single prompt this round.
    const finalPrompts = this.isFinalRound ? shuffle(getFinalRoundPrompts()) : undefined;
    const roundPrompt = this.takePrompts(1, finalPrompts)[0];
    const edgePrompts = new Array(n).fill(roundPrompt);

    const prompts = new Map<string, PromptRecord[]>();
    for (const id of order) prompts.set(id, [roundPrompt]);

    this.matchupQueue = order.map((id, i) => {
      const a = id;
      const b = order[(i + 1) % n];
      const prompt = edgePrompts[i];
      return {
        matchupId: nanoid(8),
        promptId: prompt.id,
        promptText: prompt.text,
        playerA: a,
        playerB: b,
      };
    });

    this.playerPrompts = prompts;
    this.phase = "answering";
    this.phaseEndsAt = Date.now() + this.settings.answerSeconds * 1000;
    this.timer = setTimeout(() => this.finishAnswering(), this.settings.answerSeconds * 1000);
    this.emitState();
  }

  submitAnswer(playerId: string, promptId: string, text: string): { error?: string } {
    if (this.phase !== "answering") return { error: "Answers aren't being collected right now." };
    const myPrompts = this.playerPrompts.get(playerId) ?? [];
    if (!myPrompts.some((p) => p.id === promptId)) return { error: "That's not one of your prompts." };
    const key = `${playerId}:${promptId}`;
    if (this.answersByPlayerPrompt.has(key)) return { error: "You've already submitted that answer." };
    const clean = text.trim().slice(0, 100);
    if (!clean) return { error: "Answer can't be empty." };

    const answerId = nanoid(8);
    this.answers.set(answerId, {
      id: answerId,
      promptId,
      authorId: playerId,
      text: clean,
      submittedAt: Date.now(),
    });
    this.answersByPlayerPrompt.set(key, answerId);
    this.emitState();

    const allIn = this.connectedPlayers().every((p) =>
      (this.playerPrompts.get(p.id) ?? []).every((pr) => this.answersByPlayerPrompt.has(`${p.id}:${pr.id}`))
    );
    if (allIn) this.finishAnswering();
    return {};
  }

  private finishAnswering() {
    if (this.phase !== "answering") return;
    this.clearTimer();
    // Fill any missing answers with a placeholder so every matchup has two sides.
    for (const slot of this.matchupQueue) {
      for (const pid of [slot.playerA, slot.playerB]) {
        const key = `${pid}:${slot.promptId}`;
        if (!this.answersByPlayerPrompt.has(key)) {
          const id = nanoid(8);
          this.answers.set(id, {
            id,
            promptId: slot.promptId,
            authorId: pid,
            text: "🙊 (no answer submitted in time)",
            submittedAt: Date.now(),
          });
          this.answersByPlayerPrompt.set(key, id);
        }
      }
    }
    this.matchupIndex = 0;
    this.advanceToVoting();
  }

  private buildMatchup(slot: MatchupSlot): Matchup {
    const answerAId = this.answersByPlayerPrompt.get(`${slot.playerA}:${slot.promptId}`)!;
    const answerBId = this.answersByPlayerPrompt.get(`${slot.playerB}:${slot.promptId}`)!;
    const aFirst = Math.random() < 0.5;
    const left = aFirst ? slot.playerA : slot.playerB;
    const leftAnswerId = aFirst ? answerAId : answerBId;
    const right = aFirst ? slot.playerB : slot.playerA;
    const rightAnswerId = aFirst ? answerBId : answerAId;
    return {
      id: slot.matchupId,
      promptId: slot.promptId,
      promptText: slot.promptText,
      answerA: { answerId: leftAnswerId, text: this.answers.get(leftAnswerId)!.text },
      answerB: { answerId: rightAnswerId, text: this.answers.get(rightAnswerId)!.text },
      votes: {},
    };
  }

  private advanceToVoting() {
    if (this.matchupIndex >= this.matchupQueue.length) {
      this.finishRound();
      return;
    }
    const slot = this.matchupQueue[this.matchupIndex];
    this.currentMatchup = this.buildMatchup(slot);
    this.phase = "voting";
    this.phaseEndsAt = Date.now() + this.settings.voteSeconds * 1000;
    this.timer = setTimeout(() => this.finishVoting(), this.settings.voteSeconds * 1000);
    this.emitState();
  }

  private matchupAuthors(): [string, string] | null {
    if (!this.currentMatchup) return null;
    const a1 = this.answers.get(this.currentMatchup.answerA.answerId)!.authorId;
    const a2 = this.answers.get(this.currentMatchup.answerB.answerId)!.authorId;
    return [a1, a2];
  }

  submitVote(playerId: string, matchupId: string, choice: "A" | "B"): { error?: string } {
    if (this.phase !== "voting" || !this.currentMatchup || this.currentMatchup.id !== matchupId) {
      return { error: "Voting isn't open for that matchup." };
    }
    const authors = this.matchupAuthors();
    if (authors && authors.includes(playerId)) return { error: "You can't vote on your own matchup." };
    if (this.currentMatchup.votes[playerId]) return { error: "You already voted." };
    this.currentMatchup.votes[playerId] = choice;
    this.emitState();

    const eligible = this.connectedPlayers()
      .map((p) => p.id)
      .filter((id) => !authors || !authors.includes(id));
    const votesIn = Object.keys(this.currentMatchup.votes).length;
    if (eligible.length > 0 && votesIn >= eligible.length) this.finishVoting();
    return {};
  }

  private finishVoting() {
    if (this.phase !== "voting" || !this.currentMatchup) return;
    this.clearTimer();
    const m = this.currentMatchup;
    const authors = this.matchupAuthors()!;
    const votesA = Object.values(m.votes).filter((v) => v === "A").length;
    const votesB = Object.values(m.votes).filter((v) => v === "B").length;
    const winner: "A" | "B" | "tie" = votesA === votesB ? "tie" : votesA > votesB ? "A" : "B";
    const multiplier = this.isFinalRound ? FINAL_ROUND_MULTIPLIER : 1;

    const pointsA = (votesA * POINTS_PER_VOTE + (winner === "A" ? WIN_BONUS : 0)) * multiplier;
    const pointsB = (votesB * POINTS_PER_VOTE + (winner === "B" ? WIN_BONUS : 0)) * multiplier;

    const authorA = this.players.get(authors[0]);
    const authorB = this.players.get(authors[1]);
    if (authorA) {
      authorA.score += pointsA;
      authorA.votesReceived += votesA;
    }
    if (authorB) {
      authorB.score += pointsB;
      authorB.votesReceived += votesB;
    }

    const result: MatchupResult = {
      matchupId: m.id,
      promptText: m.promptText,
      answerA: {
        text: m.answerA.text,
        authorId: authors[0],
        authorName: authorA?.name ?? "Unknown",
        votes: votesA,
      },
      answerB: {
        text: m.answerB.text,
        authorId: authors[1],
        authorName: authorB?.name ?? "Unknown",
        votes: votesB,
      },
      winner,
      pointsAwarded: { [authors[0]]: pointsA, [authors[1]]: pointsB },
    };
    this.lastResult = result;
    this.roundResults.push(result);
    this.phase = "results";
    this.phaseEndsAt = Date.now() + RESULTS_REVEAL_MS;
    this.timer = setTimeout(() => {
      this.matchupIndex += 1;
      this.advanceToVoting();
    }, RESULTS_REVEAL_MS);
    this.emitState();
  }

  private finishRound() {
    this.phase = "leaderboard";
    this.phaseEndsAt = Date.now() + ROUND_LEADERBOARD_MS;
    const wasFinal = this.isFinalRound;
    this.timer = setTimeout(() => {
      if (wasFinal) {
        this.phase = "game-over";
        this.phaseEndsAt = null;
        this.clearTimer();
        this.emitState();
      } else {
        this.beginRound();
      }
    }, ROUND_LEADERBOARD_MS);
    this.emitState();
  }

  endGameEarly(hostId: string): { error?: string } {
    const host = this.players.get(hostId);
    if (!host?.isHost) return { error: "Only the host can end the game." };
    this.clearTimer();
    this.phase = "game-over";
    this.phaseEndsAt = null;
    this.emitState();
    return {};
  }

  playAgain(hostId: string): { error?: string } {
    const host = this.players.get(hostId);
    if (!host?.isHost) return { error: "Only the host can restart." };
    this.clearTimer();
    this.phase = "lobby";
    this.phaseEndsAt = null;
    this.currentRound = 0;
    this.isFinalRound = false;
    this.answers.clear();
    this.answersByPlayerPrompt.clear();
    this.matchupQueue = [];
    this.roundResults = [];
    for (const p of this.players.values()) {
      p.score = 0;
      p.votesReceived = 0;
    }
    this.emitState();
    return {};
  }

  // ---------- chat & reactions ----------

  addChatMessage(playerId: string, text: string): ChatMessage | { error: string } {
    const p = this.players.get(playerId);
    if (!p) return { error: "You're not in this room." };
    const clean = text.trim().slice(0, 200);
    if (!clean) return { error: "Message can't be empty." };
    // Extremely light abuse protection: collapse repeated flooding & strip control chars.
    const sanitized = clean.replace(/[\u0000-\u001F]/g, "");
    const msg: ChatMessage = { id: nanoid(8), playerId, playerName: p.name, text: sanitized, sentAt: Date.now() };
    this.chatLog.push(msg);
    if (this.chatLog.length > 200) this.chatLog.shift();
    this.broadcast("chat:message", msg);
    return msg;
  }

  /** Stops every pending timer. Call this once the room is being torn down. */
  dispose() {
    this.clearTimer();
    this.cancelEmptyTimer();
    for (const p of this.players.values()) {
      if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    }
  }

  currentAnswerIds(): Set<string> {
    if (this.phase === "voting" && this.currentMatchup) {
      return new Set([this.currentMatchup.answerA.answerId, this.currentMatchup.answerB.answerId]);
    }
    if (this.phase === "results" && this.lastResult) {
      const m = this.matchupQueue[this.matchupIndex];
      if (m) {
        const aId = this.answersByPlayerPrompt.get(`${m.playerA}:${m.promptId}`);
        const bId = this.answersByPlayerPrompt.get(`${m.playerB}:${m.promptId}`);
        return new Set([aId, bId].filter(Boolean) as string[]);
      }
    }
    return new Set();
  }
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Small helper used only when broadcasting the custom prompt list right after
// a submission — individual sockets get the host-aware view via room:sync.
function hostViewFor(_room: Room): boolean {
  return false;
}
