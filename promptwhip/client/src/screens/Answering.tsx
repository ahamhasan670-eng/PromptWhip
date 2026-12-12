import { useEffect, useState } from "react";
import { useGame, ack } from "../store";
import { Timer } from "../components/Timer";

export function Answering() {
  const { state, myPlayerId } = useGame();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<Record<string, boolean>>({});

  const myPrompts = (myPlayerId && state?.prompts?.[myPlayerId]) || [];

  // Reset local draft/sent state whenever a fresh set of prompts arrives.
  useEffect(() => {
    setDrafts({});
    setSent({});
  }, [myPrompts.map((p) => p.id).join(",")]);

  if (!state) return null;
  const { snapshot } = state;
  const connected = snapshot.players.filter((p) => p.connected);
  const submittedCount = connected.filter((p) => p.hasSubmittedAnswer).length;

  async function submit(promptId: string) {
    const text = drafts[promptId];
    if (!text?.trim()) return;
    const res = await ack<any>("game:answer", { promptId, text });
    if (!res.error) setSent((s) => ({ ...s, [promptId]: true }));
  }

  return (
    <div className="stack fade-in">
      <div className="row between">
        <div>
          {snapshot.isFinalRound ? (
            <span className="final-badge">FINAL ROUND</span>
          ) : (
            <h2 style={{ margin: 0 }}>
              Round {snapshot.currentRound} of {snapshot.totalRounds}
            </h2>
          )}
          <p className="muted" style={{ margin: "6px 0 0" }}>
            Write something you'd actually laugh at. Nobody sees who wrote what.
          </p>
        </div>
        <Timer endsAt={snapshot.phaseEndsAt} />
      </div>

      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${connected.length ? (submittedCount / connected.length) * 100 : 0}%` }}
        />
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {submittedCount}/{connected.length} players done
      </p>

      <div className="stack">
        {myPrompts.map((p) => (
          <div key={p.id} className="card stack">
            <p className="prompt-banner" style={{ color: "var(--charcoal)" }}>
              {p.text}
            </p>
            <input
              className="input"
              placeholder="Your answer…"
              maxLength={100}
              disabled={!!sent[p.id]}
              value={drafts[p.id] ?? ""}
              onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && submit(p.id)}
            />
            <button className="btn primary" disabled={!!sent[p.id] || !drafts[p.id]?.trim()} onClick={() => submit(p.id)}>
              {sent[p.id] ? "Submitted ✓" : "Submit answer"}
            </button>
          </div>
        ))}
        {myPrompts.length === 0 && (
          <p className="muted center">You're sitting this round out — hang tight while everyone else answers.</p>
        )}
      </div>
    </div>
  );
}
