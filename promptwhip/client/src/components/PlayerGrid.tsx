import { PlayerPublic } from "../types";

export function PlayerGrid({
  players,
  showScore = false,
  hostControls,
  onKick,
  onTransfer,
}: {
  players: PlayerPublic[];
  showScore?: boolean;
  hostControls?: boolean;
  onKick?: (id: string) => void;
  onTransfer?: (id: string) => void;
}) {
  return (
    <div className="player-grid">
      {players.map((p) => (
        <div key={p.id} className={`player-chip${p.connected ? "" : " offline"}`}>
          <span className={`dot${p.connected ? "" : " off"}`} />
          {p.isHost && <span className="crown" title="Host">👑</span>}
          <span>{p.name}</span>
          {showScore && <span className="muted">· {p.score} pts</span>}
          {p.hasSubmittedAnswer && <span title="Answered">✅</span>}
          {hostControls && (
            <span className="row" style={{ gap: 4, marginLeft: 4 }}>
              <button
                className="btn small ghost"
                style={{ color: "var(--charcoal)", padding: "2px 8px" }}
                onClick={() => onTransfer?.(p.id)}
                title="Make host"
              >
                👑
              </button>
              <button
                className="btn small danger"
                style={{ padding: "2px 8px" }}
                onClick={() => onKick?.(p.id)}
                title="Remove player"
              >
                ✕
              </button>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
