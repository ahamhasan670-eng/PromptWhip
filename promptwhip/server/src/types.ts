// Core domain types for PromptWhip. The server is the single source of truth for
// all of these — clients only ever render what the server sends them.

// isFinalRound (on the snapshot) distinguishes a normal round from the
// special final round while re-using the same phase machine, so the client
// only needs one set of screens.
export type GamePhase =
  | "lobby"
  | "answering"
  | "voting"
  | "results"
  | "leaderboard"
  | "game-over";

export type PromptSourceMode = "built-in" | "custom" | "mixture" | "categories";

export interface GameSettings {
  maxPlayers: number; // 3-24
  answerSeconds: number; // host-configurable timer
  voteSeconds: number;
  rounds: number; // number of regular rounds (final round is separate)
  promptSource: PromptSourceMode;
  categories: string[]; // used when promptSource === "categories"
  customPromptRatio: number; // 0-1, used when promptSource === "mixture"
}

export interface PlayerPublic {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  score: number;
  votesReceived?: number;
  hasSubmittedAnswer?: boolean;
}

export interface PromptRecord {
  id: string;
  text: string;
  category: string;
  isCustom: boolean;
  authorId?: string;
}

export interface Answer {
  id: string;
  promptId: string;
  authorId: string;
  text: string;
  submittedAt: number;
}

export interface Matchup {
  id: string;
  promptId: string;
  promptText: string;
  answerA: { answerId: string; text: string };
  answerB: { answerId: string; text: string };
  votes: Record<string, "A" | "B">; // voterId -> choice
}

export interface MatchupResult {
  matchupId: string;
  promptText: string;
  answerA: { text: string; authorId: string; authorName: string; votes: number };
  answerB: { text: string; authorId: string; authorName: string; votes: number };
  winner: "A" | "B" | "tie";
  pointsAwarded: Record<string, number>; // playerId -> points gained this matchup
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  sentAt: number;
}

export interface ReactionEvent {
  id: string;
  targetAnswerId: string;
  emoji: string;
  fromPlayerId: string;
}

export interface RoomStateSnapshot {
  code: string;
  phase: GamePhase;
  hostId: string;
  settings: GameSettings;
  players: PlayerPublic[];
  currentRound: number;
  totalRounds: number;
  isFinalRound: boolean;
  phaseEndsAt: number | null; // epoch ms, authoritative deadline
  // Phase-specific payloads are attached on top of the snapshot by the caller.
}

export const DEFAULT_SETTINGS: GameSettings = {
  maxPlayers: 12,
  answerSeconds: 60,
  voteSeconds: 20,
  rounds: 3,
  promptSource: "built-in",
  categories: [],
  customPromptRatio: 0.5,
};

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS_HARD_CAP = 24;
