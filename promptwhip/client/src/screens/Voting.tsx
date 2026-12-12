import { useEffect, useState } from "react";
import { useGame, ack } from "../store";
import { Timer } from "../components/Timer";
import { ReactionBar, FloatingReactions } from "../components/Reactions";

export function Voting() {
  const { state, myPlayerId } = useGame();
  const [myVote, setMyVote] = useState<"A" | "B" | null>(null);
  const [busy, setBusy] = useState(false);

  const matchup = state?.matchup;

  useEffect(() => {
    setMyVote(null);
  }, [matchup?.id]);

  if (!state || !matchup) return null;
  const { snapshot } = state;
  const excluded = state.excludedPlayerIds ?? [];
  const amExcluded = !!myPlayerId && excluded.includes(myPlayerId);
  const eligibleVoters = snapshot.players.filter((p) => p.connected && !excluded.includes(p.id)).length;
  const votesIn = Object.keys(matchup.votes).length;

  async function vote(choice: "A" | "B") {
    if (myVote || amExcluded || busy) return;
    setBusy(true);
    const res = await ack<any>("game:vote", { matchupId: matchup!.id, choice });
    setBusy(false);
    if (!res.error) setMyVote(choice);
  }

  return (
    <div className="stack fade-in">
      <div className="row between">
        <div>
          <h2 style={{ margin: 0 }}>Vote for the better answer</h2>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            Matchup {state.matchupNumber} of {state.totalMatchups}
            {snapshot.isFinalRound ? " · Final round" : ""}
          </p>
        </div>
        <Timer endsAt={snapshot.phaseEndsAt} />
      </div>

      <p className="prompt-banner confetti-pop">{matchup.promptText}</p>

      {amExcluded && <p className="pill center" style={{ alignSelf: "center" }}>🤐 You wrote one of these — sit back and watch.</p>}

      <div className="matchup-grid">
        {(["A", "B"] as const).map((side) => {
          const ans = side === "A" ? matchup.answerA : matchup.answerB;
          const disabled = amExcluded || !!myVote;
          return (
            <div key={ans.answerId} className="stack">
              <div
                className={`card answer-card${myVote === side ? " voted" : ""}${disabled ? " disabled" : ""}`}
                onClick={() => vote(side)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && vote(side)}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-disabled={disabled}
              >
                {ans.text}
              </div>
              <FloatingReactions targetAnswerId={ans.answerId} />
              {!amExcluded && <ReactionBar targetAnswerId={ans.answerId} />}
            </div>
          );
        })}
      </div>

      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${eligibleVoters ? (votesIn / eligibleVoters) * 100 : 0}%` }} />
      </div>
      <p className="muted center" style={{ margin: 0 }}>
        {votesIn}/{eligibleVoters} votes in
      </p>
    </div>
  );
}
