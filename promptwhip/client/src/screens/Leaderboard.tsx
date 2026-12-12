import { useGame, ack } from "../store";
import { Logo } from "../components/Logo";

export function Leaderboard() {
  const { state, isHost, leaveRoom } = useGame();
  if (!state) return null;
  const { snapshot } = state;
  const isGameOver = snapshot.phase === "game-over";
  const ranked = (isGameOver ? state.finalLeaderboard : [...snapshot.players].sort((a, b) => b.score - a.score)) ?? [];

  function playAgain() {
    ack("host:playAgain");
  }

  return (
    <div className="stack fade-in">
      {isGameOver ? (
        <div className="center stack">
          <Logo small />
          <h2>Final leaderboard</h2>
          {ranked[0] && <p className="tagline center">🏆 {ranked[0].name} takes the crown!</p>}
        </div>
      ) : (
        <h2>
          {snapshot.isFinalRound ? "Final round" : `Round ${snapshot.currentRound}`} leaderboard
        </h2>
      )}

      <div className="stack">
        {ranked.map((p, i) => (
          <div key={p.id} className={`leaderboard-row${i === 0 ? " first" : ""}`}>
            <div className="leaderboard-rank">{i === 0 ? "🏆" : `#${i + 1}`}</div>
            <div style={{ flex: 1 }}>
              <strong>{p.name}</strong>
              {isGameOver && p.votesReceived !== undefined && (
                <div className="muted" style={{ fontSize: "0.82rem" }}>
                  {p.votesReceived} total votes received
                </div>
              )}
            </div>
            <div style={{ fontFamily: "var(--font-display)" }}>{p.score} pts</div>
          </div>
        ))}
      </div>

      {isGameOver &&
        (isHost ? (
          <div className="row wrap">
            <button className="btn primary block" onClick={playAgain}>
              Play again
            </button>
            <button className="btn ghost" onClick={leaveRoom}>
              Leave
            </button>
          </div>
        ) : (
          <p className="muted center">Waiting for the host to start a new game, or you can leave.</p>
        ))}
    </div>
  );
}
