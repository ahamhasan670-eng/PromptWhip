import { useGame } from "../store";

export function Results() {
  const { state } = useGame();
  const result = state?.result;
  if (!state || !result) return null;
  const { snapshot } = state;

  const sides = [
    { key: "A" as const, data: result.answerA },
    { key: "B" as const, data: result.answerB },
  ];

  return (
    <div className="stack fade-in">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Results are in!</h2>
        <span className="pill">
          Matchup {state.matchupNumber}/{state.totalMatchups}
        </span>
      </div>
      <p className="prompt-banner">{result.promptText}</p>

      <div className="matchup-grid">
        {sides.map(({ key, data }) => (
          <div
            key={key}
            className={`card answer-card confetti-pop${result.winner === key ? " winner" : ""}`}
            style={{ flexDirection: "column", gap: 8 }}
          >
            {result.winner === key && <div style={{ fontSize: "1.6rem" }}>🏆</div>}
            <div className="vote-count">{data.votes} vote{data.votes === 1 ? "" : "s"}</div>
            <div>{data.text}</div>
            <div className="pill" style={{ marginTop: 6 }}>
              {data.authorName}
            </div>
            <div className="muted">+{result.pointsAwarded[data.authorId] ?? 0} pts</div>
          </div>
        ))}
      </div>

      {result.winner === "tie" && <p className="muted center">It's a tie — both players keep their dignity intact.</p>}

      {snapshot.isFinalRound && <p className="center final-badge">Final round points are tripled!</p>}
    </div>
  );
}
