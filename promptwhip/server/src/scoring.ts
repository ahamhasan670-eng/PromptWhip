export const POINTS_PER_VOTE = 150;
export const WIN_BONUS = 350;
export const FINAL_ROUND_MULTIPLIER = 3;

export const TIMER_PRESETS = {
  answer: [30, 45, 60, 90],
  vote: [10, 15, 20, 30],
};

export const RESULTS_REVEAL_MS = 7000;
export const ROUND_LEADERBOARD_MS = 6000;
export const RECONNECT_GRACE_MS = 2 * 60 * 1000; // 2 minutes to come back
export const LOBBY_EMPTY_CLEANUP_MS = 10 * 60 * 1000; // cleanup if room sits empty
