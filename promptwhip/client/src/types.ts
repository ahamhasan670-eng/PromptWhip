export type GamePhase = "lobby" | "answering" | "voting" | "results" | "leaderboard" | "game-over";

export type PromptSourceMode = "built-in" | "custom" | "mixture" | "categories";

export interface GameSettings {
  maxPlayers: number;
  answerSeconds: number;
  voteSeconds: number;
  rounds: number;
  promptSource: PromptSourceMode;
  categories: string[];
  customPromptRatio: number;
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
}

export interface MatchupView {
  id: string;
  promptId: string;
  promptText: string;
  answerA: { answerId: string; text: string };
  answerB: { answerId: string; text: string };
  votes: Record<string, "A" | "B">;
}

export interface MatchupResult {
  matchupId: string;
  promptText: string;
  answerA: { text: string; authorId: string; authorName: string; votes: number };
  answerB: { text: string; authorId: string; authorName: string; votes: number };
  winner: "A" | "B" | "tie";
  pointsAwarded: Record<string, number>;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  sentAt: number;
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
  phaseEndsAt: number | null;
}

export interface RoomStateEvent {
  snapshot: RoomStateSnapshot;
  prompts?: Record<string, PromptRecord[]>;
  matchup?: MatchupView;
  excludedPlayerIds?: string[];
  matchupNumber?: number;
  totalMatchups?: number;
  result?: MatchupResult;
  roundResults?: MatchupResult[];
  finalLeaderboard?: PlayerPublic[];
}

export interface CustomPromptView {
  id: string;
  text: string;
  status: "pending" | "approved" | "rejected";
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

export const CATEGORY_LABELS: Record<string, string> = {
  absurd: "Absurd situations",
  everyday_life: "Everyday life",
  hypothetical: "Hypothetical scenarios",
  school_work: "School & work",
  food: "Food",
  pop_culture: "Pop culture",
  social_situations: "Social situations",
  ridiculous_inventions: "Ridiculous inventions",
  history: "History",
  animals: "Animals",
  technology: "Technology",
};
