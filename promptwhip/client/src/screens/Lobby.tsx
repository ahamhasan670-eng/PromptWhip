import { useState } from "react";
import { useGame, ack } from "../store";
import { Logo } from "../components/Logo";
import { PlayerGrid } from "../components/PlayerGrid";
import { MIN_PLAYERS_LABEL } from "../constants";

export function Lobby({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { state, isHost, leaveRoom, customPrompts } = useGame();
  const [promptText, setPromptText] = useState("");
  const [starting, setStarting] = useState(false);
  const [promptMsg, setPromptMsg] = useState<string | null>(null);

  if (!state) return null;
  const { snapshot } = state;
  const connectedCount = snapshot.players.filter((p) => p.connected).length;
  const canStart = connectedCount >= 3;

  async function submitPrompt() {
    const res = await ack<any>("prompts:submitCustom", promptText);
    if (res.error) setPromptMsg(res.error);
    else {
      setPromptMsg("Added! Waiting on host approval.");
      setPromptText("");
    }
    setTimeout(() => setPromptMsg(null), 3000);
  }

  async function start() {
    setStarting(true);
    const res = await ack<any>("game:start");
    if (res.error) setStarting(false);
  }

  function kick(targetId: string) {
    ack("host:kick", { targetId });
  }
  function transfer(targetId: string) {
    ack("host:transfer", { targetId });
  }
  function review(promptId: string, decision: "approved" | "rejected") {
    ack("prompts:review", { promptId, decision });
  }

  const pending = customPrompts.filter((p) => p.status === "pending");
  const approvedCount = customPrompts.filter((p) => p.status === "approved").length;

  return (
    <div className="stack fade-in">
      <div className="row between wrap">
        <Logo small />
        <button className="btn small ghost" onClick={leaveRoom}>
          Leave room
        </button>
      </div>

      <div className="card center">
        <p className="muted" style={{ margin: 0 }}>
          Room code
        </p>
        <div className="room-code">{snapshot.code}</div>
        <p className="muted" style={{ margin: 0 }}>
          Share this code — players join at this page from their own device.
        </p>
      </div>

      <div className="row between wrap">
        <h3>
          Players ({connectedCount}/{snapshot.settings.maxPlayers})
        </h3>
        {isHost && (
          <button className="btn small mint" onClick={onOpenSettings}>
            ⚙ Game settings
          </button>
        )}
      </div>
      <PlayerGrid
        players={snapshot.players}
        hostControls={isHost}
        onKick={kick}
        onTransfer={transfer}
      />
      {!canStart && <p className="muted">{MIN_PLAYERS_LABEL}</p>}

      <div className="surface-card stack">
        <h3 style={{ margin: 0 }}>Add a custom prompt</h3>
        <p className="muted" style={{ margin: 0 }}>
          {approvedCount} approved so far. The host reviews prompts before they can appear in the game.
        </p>
        <div className="row wrap">
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            value={promptText}
            maxLength={140}
            placeholder="A terrible name for a ___…"
            onChange={(e) => setPromptText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitPrompt()}
          />
          <button className="btn small" onClick={submitPrompt} disabled={promptText.trim().length < 8}>
            Submit
          </button>
        </div>
        {promptMsg && <p className="muted">{promptMsg}</p>}
      </div>

      {isHost && pending.length > 0 && (
        <div className="surface-card stack">
          <h3 style={{ margin: 0 }}>Review submitted prompts ({pending.length} pending)</h3>
          {pending.map((p) => (
            <div key={p.id} className="row between" style={{ background: "var(--ink)", padding: 10, borderRadius: 10 }}>
              <span>{p.text}</span>
              <span className="row">
                <button className="btn small mint" onClick={() => review(p.id, "approved")}>
                  ✓ Approve
                </button>
                <button className="btn small danger" onClick={() => review(p.id, "rejected")}>
                  ✕ Reject
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {isHost ? (
        <button className="btn primary block" disabled={!canStart || starting} onClick={start}>
          {starting ? "Starting…" : "Start game"}
        </button>
      ) : (
        <p className="muted center">Waiting for the host to start the game…</p>
      )}
    </div>
  );
}
